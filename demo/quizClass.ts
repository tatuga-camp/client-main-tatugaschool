// The simulated class of topic "make-a-quiz": sample students who take the
// visitor's quiz after it is published.
//
// Pure: no timers, no randomness, no storage. Publishing fixes a plan for
// each assigned student (when they start, how fast they answer, whether they
// hand in, how well they do). Everything the teacher screens show (monitor
// row, attempt, answers, scores, integrity events, risk) is computed from that
// plan, the quiz's current questions and settings, and the time asked about.
// Asking again later gives a later picture, so the monitor moves on its own.
//
// Rules are copied from servers/server-main-tatugaschool/src:
// - quiz/grading.ts gradeQuestion / normalizeBlankAnswer / sumScores
// - quiz/quiz-settings.ts computeDeadline
// - quiz-integrity/integrity-summary.ts summarizeEvents
// - quiz-integrity/risk-rules.ts ruleRiskScore
// - quiz-integrity/monitor-status.ts deriveMonitorStatus
// - quiz/quiz-attempt.service.ts finalizeAttempt (graded on submit: REVIEWD,
//   unanswered questions get an empty answer worth 0)

import type {
  AssignmentOnQuiz,
  QuizAttempt,
  QuizIntegrityEventType,
  QuizIntegritySummary,
  QuizMonitorStatus,
  QuizReviewEvent,
  QuizScoringMode,
  QuizSettings,
  StudentOnQuiz,
} from "../interfaces";

// ---- The plan, kept in the demo store ----------------------------------------

/** How a planned student answers one question. */
type AnswerKind = "right" | "partial" | "wrong";

export type DemoQuizStudentPlan = {
  studentOnAssignmentId: string;
  /** When the attempt starts, after publishing; null: never starts. */
  startAfterMs: number | null;
  /** Answers are spread evenly over this time from the start. */
  answeringMs: number;
  /** When the student hands in, after the start; null: never does. */
  submitAfterMs: number | null;
  /** Picks right, partial or wrong answers (see answerKind). */
  seed: number;
  /** Test mode at publishing: away / return and other integrity events. */
  events: { afterMs: number; type: QuizIntegrityEventType; durationMs: number | null }[];
  /** "Reset attempt": an attempt started before this time is gone. ISO. */
  resetAt?: string;
  /** The teacher's score overrides, by question. */
  overrides?: { questionId: string; score: number }[];
};

/** One per published quiz, made the first time it is published. */
export type DemoQuizRun = {
  id: string;
  assignmentId: string;
  /** ISO time the quiz was first published. */
  publishedAt: string;
  /** Test mode was on when it was published: one student wanders off. */
  testMode: boolean;
  students: DemoQuizStudentPlan[];
};

const SECOND = 1000;

/**
 * The plan for a quiz published at `publishedAt` (ISO), for the assigned
 * students in roster order. Every status shows within about 90 seconds:
 * - the last student never starts (NOT_STARTED);
 * - the one before starts late, is slow and never hands in (ANSWERING, even
 *   with a 1-minute time limit until 90 s);
 * - with test mode on, the one before that leaves the quiz several times,
 *   pastes, uses a translator and finally stays away (AWAY, high risk);
 * - everyone else starts 4-5 s apart and hands in 20-45 s later (SUBMITTED).
 */
export function planQuizRun(input: {
  id: string;
  assignmentId: string;
  publishedAt: string;
  testMode: boolean;
  studentOnAssignmentIds: string[];
}): DemoQuizRun {
  const ids = input.studentOnAssignmentIds;
  const n = ids.length;
  const neverStarts = n >= 3 ? n - 1 : -1;
  const slow = n >= 3 ? n - 2 : -1;
  const wanders = input.testMode && n >= 4 ? n - 3 : -1;
  let submitter = 0;
  const students = ids.map((studentOnAssignmentId, index): DemoQuizStudentPlan => {
    const base = { studentOnAssignmentId, seed: index, events: [] };
    if (index === neverStarts) {
      return { ...base, startAfterMs: null, answeringMs: 0, submitAfterMs: null };
    }
    if (index === slow) {
      return {
        ...base,
        // Late enough that a 1-minute time limit (the shortest the settings
        // allow) still leaves this student answering until 90 s.
        startAfterMs: 30 * SECOND,
        answeringMs: 160 * SECOND,
        submitAfterMs: null,
      };
    }
    if (index === wanders) {
      return {
        ...base,
        startAfterMs: 6 * SECOND,
        answeringMs: 120 * SECOND,
        submitAfterMs: null,
        events: [
          { afterMs: 12 * SECOND, type: "HIDDEN", durationMs: null },
          { afterMs: 20 * SECOND, type: "TRANSLATE_DETECTED", durationMs: null },
          { afterMs: 47 * SECOND, type: "VISIBLE", durationMs: 35 * SECOND },
          { afterMs: 50 * SECOND, type: "HIDDEN", durationMs: null },
          { afterMs: 56 * SECOND, type: "VISIBLE", durationMs: 6 * SECOND },
          { afterMs: 58 * SECOND, type: "PASTE_ATTEMPT", durationMs: null },
          { afterMs: 62 * SECOND, type: "HIDDEN", durationMs: null },
        ],
      };
    }
    const order = submitter;
    submitter += 1;
    const answeringMs = (16 + (order % 4) * 8) * SECOND;
    return {
      ...base,
      startAfterMs: (3 + order * 4.5) * SECOND,
      answeringMs,
      submitAfterMs: answeringMs + 4 * SECOND,
    };
  });
  return {
    id: input.id,
    assignmentId: input.assignmentId,
    publishedAt: input.publishedAt,
    testMode: input.testMode,
    students,
  };
}

// ---- Server rules -----------------------------------------------------------

const AWAY_STALE_MS = 25_000;
const MIN_EXIT_MS = 1_000;
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const AWAY_TYPES = new Set<QuizIntegrityEventType>(["HIDDEN", "BLUR", "PAGE_HIDE"]);
const RETURN_TYPES = new Set<QuizIntegrityEventType>(["VISIBLE", "FOCUS", "PAGE_SHOW"]);

export const DEFAULT_QUIZ_SETTINGS: QuizSettings = {
  scoringMode: "ALL_OR_NOTHING",
  timeLimitMinutes: null,
  shuffleQuestions: false,
  shuffleOptions: false,
  testMode: false,
  showAnswersAfterSubmit: false,
  passPercent: null,
};

/** quiz-settings.ts withDefaultQuizSettings / mergeQuizSettings. */
export function withDefaultQuizSettings(
  ...patches: (Partial<QuizSettings> | null | undefined)[]
): QuizSettings {
  const out: QuizSettings = { ...DEFAULT_QUIZ_SETTINGS };
  for (const patch of patches) {
    for (const [key, value] of Object.entries(patch ?? {})) {
      if (value !== undefined) (out as Record<string, unknown>)[key] = value;
    }
  }
  return out;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function reorderThaiMarks(value: string): string {
  let previous: string;
  let current = value;
  do {
    previous = current;
    current = current
      .replace(/([่-๋])([ัิ-ฺ็])/g, "$2$1")
      .replace(/(ำ)([่-๋])/g, "$2$1");
  } while (current !== previous);
  return current;
}

export function normalizeBlankAnswer(value: string): string {
  return reorderThaiMarks(value.normalize("NFC"))
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();
}

type GivenAnswer = {
  selectedOptionIds: string[];
  blankAnswers: { blankId: string; value: string }[];
};

/** grading.ts gradeQuestion. */
export function gradeQuestion(
  question: Pick<AssignmentOnQuiz, "type" | "points" | "options" | "blanks">,
  answer: GivenAnswer | null,
  mode: QuizScoringMode,
): number {
  if (!answer) return 0;
  const points = question.points;
  if (question.type === "SINGLE") {
    const correct = question.options.find((o) => o.isCorrect);
    if (!correct) return 0;
    return answer.selectedOptionIds.length === 1 &&
      answer.selectedOptionIds[0] === correct.id
      ? points
      : 0;
  }
  if (question.type === "MULTIPLE") {
    const correctIds = new Set(
      question.options.filter((o) => o.isCorrect).map((o) => o.id),
    );
    if (correctIds.size === 0) return 0;
    const validIds = new Set(question.options.map((o) => o.id));
    const picked = new Set(
      answer.selectedOptionIds.filter((id) => validIds.has(id)),
    );
    const correctPicked = Array.from(picked).filter((id) => correctIds.has(id))
      .length;
    const wrongPicked = picked.size - correctPicked;
    if (mode === "ALL_OR_NOTHING") {
      return correctPicked === correctIds.size && wrongPicked === 0 ? points : 0;
    }
    return round2(
      (points * Math.max(0, correctPicked - wrongPicked)) / correctIds.size,
    );
  }
  if (question.blanks.length === 0) return 0;
  const given = new Map(
    answer.blankAnswers.map((b) => [b.blankId, normalizeBlankAnswer(b.value)]),
  );
  const matched = question.blanks.filter((blank) => {
    const value = given.get(blank.id);
    if (!value) return false;
    return blank.acceptedAnswers.some((a) => normalizeBlankAnswer(a) === value);
  }).length;
  if (mode === "ALL_OR_NOTHING") {
    return matched === question.blanks.length ? points : 0;
  }
  return round2((points * matched) / question.blanks.length);
}

export function sumScores(scores: number[]): number {
  return round2(scores.reduce((total, s) => total + s, 0));
}

/** student-question.mapper.ts isAnswered. */
export function isAnswered(answer: GivenAnswer): boolean {
  return (
    answer.selectedOptionIds.length > 0 ||
    answer.blankAnswers.some((b) => b.value.trim().length > 0)
  );
}

function emptySummary(): QuizIntegritySummary {
  return {
    exitCount: 0,
    totalAwayMs: 0,
    longestAwayMs: 0,
    blurCount: 0,
    translateDetected: false,
    pasteAttempts: 0,
    copyAttempts: 0,
    fullscreenExits: 0,
    screenshotKeyCount: 0,
    heartbeatGapCount: 0,
    longestHeartbeatGapMs: 0,
  };
}

/** integrity-summary.ts summarizeEvents. */
export function summarizeEvents(
  events: { type: QuizIntegrityEventType; durationMs: number | null }[],
): QuizIntegritySummary {
  const s = emptySummary();
  for (const e of events) {
    const d = e.durationMs ?? 0;
    switch (e.type) {
      case "VISIBLE":
      case "FOCUS":
        if (e.type === "FOCUS") s.blurCount += 1;
        if (d >= MIN_EXIT_MS) {
          s.exitCount += 1;
          s.totalAwayMs += d;
          s.longestAwayMs = Math.max(s.longestAwayMs, d);
        }
        break;
      case "TRANSLATE_DETECTED":
        s.translateDetected = true;
        break;
      case "PASTE_ATTEMPT":
        s.pasteAttempts += 1;
        break;
      case "COPY_ATTEMPT":
        s.copyAttempts += 1;
        break;
      case "FULLSCREEN_EXIT":
        s.fullscreenExits += 1;
        break;
      case "SCREENSHOT_KEY":
        s.screenshotKeyCount += 1;
        break;
      case "HEARTBEAT_GAP":
        s.heartbeatGapCount += 1;
        s.longestHeartbeatGapMs = Math.max(s.longestHeartbeatGapMs, d);
        break;
      default:
        break;
    }
  }
  return s;
}

/** risk-rules.ts ruleRiskScore. */
export function ruleRiskScore(s: QuizIntegritySummary): number {
  let score = 0;
  score += Math.max(0, s.exitCount - 1) * 8;
  score += Math.min(30, s.totalAwayMs / 1000 / 4);
  score += s.longestAwayMs > 30_000 ? 15 : 0;
  score += s.translateDetected ? 25 : 0;
  score += Math.min(20, s.pasteAttempts * 10);
  score += Math.min(20, s.screenshotKeyCount * 10);
  score += Math.min(10, s.heartbeatGapCount * 5);
  return Math.min(100, Math.round(score));
}

/** quiz-settings.ts computeDeadline. */
export function computeDeadline(
  startedAt: number,
  timeLimitMinutes: number | null | undefined,
  dueDate: number | null,
): number | null {
  const candidates: number[] = [];
  if (timeLimitMinutes) candidates.push(startedAt + timeLimitMinutes * 60_000);
  if (dueDate !== null) candidates.push(dueDate);
  return candidates.length > 0 ? Math.min(...candidates) : null;
}

// ---- Answers -----------------------------------------------------------------

/** A stable 24-hex id for a student's answer to a question (FNV-1a based). */
export function answerId(studentOnAssignmentId: string, questionId: string): string {
  const text = `${studentOnAssignmentId}:${questionId}`;
  let out = "";
  for (let round = 0; round < 3; round += 1) {
    let hash = 0x811c9dc5 ^ (round * 0x9e3779b9);
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    out += (hash >>> 0).toString(16).padStart(8, "0");
  }
  return out;
}

/** Mostly right, some half right, a few wrong, varied by student and question. */
export function answerKind(seed: number, questionIndex: number): AnswerKind {
  const r = (seed * 5 + questionIndex * 3) % 7;
  if (r < 4) return "right";
  if (r < 6) return "partial";
  return "wrong";
}

const WRONG_BLANK = "x";

/** What a student of this kind picks or types for `question`. */
export function plannedAnswer(
  question: Pick<AssignmentOnQuiz, "type" | "options" | "blanks">,
  kind: AnswerKind,
): GivenAnswer {
  if (question.type === "FILL_BLANK") {
    const half = Math.floor(question.blanks.length / 2);
    return {
      selectedOptionIds: [],
      blankAnswers: question.blanks.map((blank, index) => {
        const right =
          kind === "right" || (kind === "partial" && index < half);
        return {
          blankId: blank.id,
          value: right ? (blank.acceptedAnswers[0] ?? WRONG_BLANK) : WRONG_BLANK,
        };
      }),
    };
  }
  const correct = question.options.filter((o) => o.isCorrect).map((o) => o.id);
  const wrong = question.options.filter((o) => !o.isCorrect).map((o) => o.id);
  const firstWrong = wrong.length > 0 ? [wrong[0]] : correct.slice(0, 1);
  if (question.type === "SINGLE") {
    return {
      selectedOptionIds: kind === "right" ? correct.slice(0, 1) : firstWrong,
      blankAnswers: [],
    };
  }
  let picked: string[];
  if (kind === "right") picked = correct;
  else if (kind === "partial") {
    picked =
      correct.length > 1
        ? correct.slice(0, correct.length - 1)
        : [...correct, ...wrong.slice(0, 1)];
  } else picked = firstWrong;
  return { selectedOptionIds: picked, blankAnswers: [] };
}

// ---- One student at one moment -------------------------------------------------

export type SimulatedStudent = {
  studentOnAssignmentId: string;
  /** null: not started (or reset). */
  attempt: QuizAttempt | null;
  /** Saved answers, in question order; graded (score set) once submitted. */
  answers: StudentOnQuiz[];
  answeredCount: number;
  monitorStatus: QuizMonitorStatus;
  /** What StudentOnAssignment holds: PENDDING until handed in, then REVIEWD with the total. */
  status: "PENDDING" | "REVIEWD";
  score: number | null;
  completedAt: string | null;
  /** Integrity events up to now, oldest first. */
  events: QuizReviewEvent[];
};

export type QuizClassInput = {
  run: DemoQuizRun;
  /** The quiz's questions, in order. */
  questions: AssignmentOnQuiz[];
  /** The quiz's settings (missing values take the defaults). */
  settings: Partial<QuizSettings> | null | undefined;
  /** The quiz's due date (ISO), if any. */
  dueDate?: string | null;
  /** "Assign at" (ISO): nobody can start before it (quiz-access.ts studentQuiz). */
  beginDate?: string | null;
  now: number;
};

const iso = (time: number) => new Date(time).toISOString();

function notStarted(studentOnAssignmentId: string): SimulatedStudent {
  return {
    studentOnAssignmentId,
    attempt: null,
    answers: [],
    answeredCount: 0,
    monitorStatus: "NOT_STARTED",
    status: "PENDDING",
    score: null,
    completedAt: null,
    events: [],
  };
}

/** The student's attempt as the server would show it at `input.now`. */
export function simulateStudent(
  plan: DemoQuizStudentPlan | undefined,
  input: QuizClassInput,
  studentOnAssignmentId = plan?.studentOnAssignmentId ?? "",
): SimulatedStudent {
  if (!plan || plan.startAfterMs === null) return notStarted(studentOnAssignmentId);
  const { now, questions } = input;
  const settings = withDefaultQuizSettings(input.settings);
  const published = Date.parse(input.run.publishedAt);
  const begin = input.beginDate ? Date.parse(input.beginDate) : NaN;
  // A quiz scheduled for later opens then; the class starts from that moment.
  const opensAt = Number.isNaN(begin) ? published : Math.max(published, begin);
  const startedAt = opensAt + plan.startAfterMs;
  if (Number.isNaN(startedAt) || now < startedAt) return notStarted(studentOnAssignmentId);
  const resetAt = plan.resetAt ? Date.parse(plan.resetAt) : NaN;
  // A reset clears the attempt; these students do not take it again.
  if (!Number.isNaN(resetAt) && resetAt >= startedAt) {
    return notStarted(studentOnAssignmentId);
  }

  const due = input.dueDate ? Date.parse(input.dueDate) : NaN;
  // student-quiz.service.ts start: a due date already past does not close a late start.
  const dueDate = !Number.isNaN(due) && due > startedAt ? due : null;
  const deadlineAt = computeDeadline(startedAt, settings.timeLimitMinutes, dueDate);
  const plannedSubmit =
    plan.submitAfterMs === null ? Infinity : startedAt + plan.submitAfterMs;
  // The student app hands in by itself when time runs out.
  const submitAt = Math.min(plannedSubmit, deadlineAt ?? Infinity);
  const submitted = submitAt <= now;
  const until = submitted ? submitAt : now;

  // Events while the attempt is open.
  const events: QuizReviewEvent[] = plan.events
    .map((event, index) => ({ event, index, at: startedAt + event.afterMs }))
    .filter(({ at }) => at <= until)
    .map(({ event, index, at }) => ({
      id: answerId(plan.studentOnAssignmentId, `event-${index}`),
      type: event.type,
      serverAt: iso(at),
      clientAt: iso(at),
      durationMs: event.durationMs,
    }));
  const lastAwayReturn = [...events]
    .reverse()
    .find((e) => AWAY_TYPES.has(e.type) || RETURN_TYPES.has(e.type));
  const awayNow = !!lastAwayReturn && AWAY_TYPES.has(lastAwayReturn.type);

  const overrides = new Map(
    (plan.overrides ?? []).map((o) => [o.questionId, o.score]),
  );
  const answers: StudentOnQuiz[] = [];
  const scores: number[] = [];
  let answeredCount = 0;
  questions.forEach((question, index) => {
    const answeredAt =
      startedAt + (plan.answeringMs * (index + 1)) / (questions.length + 1);
    const given = answeredAt <= until;
    const answer: GivenAnswer = given
      ? plannedAnswer(question, answerKind(plan.seed, index))
      : { selectedOptionIds: [], blankAnswers: [] };
    // Unanswered questions have no answer until finalize writes an empty one.
    if (!given && !submitted) return;
    if (given && isAnswered(answer)) answeredCount += 1;
    let score: number | null = null;
    let teacherOverridden = false;
    if (submitted) {
      const override = overrides.get(question.id);
      if (override !== undefined) {
        score = override;
        teacherOverridden = true;
      } else {
        score = given ? gradeQuestion(question, answer, settings.scoringMode) : 0;
      }
      scores.push(score);
    }
    answers.push({
      id: answerId(plan.studentOnAssignmentId, question.id),
      selectedOptionIds: answer.selectedOptionIds,
      blankAnswers: answer.blankAnswers,
      score,
      teacherOverridden,
      assignmentOnQuizId: question.id,
      studentOnAssignmentId: plan.studentOnAssignmentId,
    });
  });

  // Heartbeats keep lastSeenAt fresh while the quiz is open on screen.
  const lastEventAt = events.length
    ? Date.parse(events[events.length - 1].serverAt)
    : startedAt;
  const lastSeenAt = submitted ? submitAt : awayNow ? lastEventAt : now;
  const summary = summarizeEvents(events);
  const attempt: QuizAttempt = {
    startedAt: iso(startedAt),
    deadlineAt: deadlineAt === null ? null : iso(deadlineAt),
    submittedAt: submitted ? iso(submitAt) : null,
    lastSeenAt: iso(lastSeenAt),
    shuffleSeed: plan.seed + 1,
    integritySummary: summary,
    riskScore: ruleRiskScore(summary),
    riskSource: "RULE",
    riskPattern: null,
    riskConfidence: null,
    riskCheckedAt: null,
  };

  // monitor-status.ts deriveMonitorStatus (with the monitor's six-hour window).
  let monitorStatus: QuizMonitorStatus = "ANSWERING";
  if (submitted) monitorStatus = "SUBMITTED";
  else if (settings.testMode) {
    const recent =
      lastAwayReturn && now - Date.parse(lastAwayReturn.serverAt) <= SIX_HOURS_MS;
    if (recent && awayNow) monitorStatus = "AWAY";
    else if (now - lastSeenAt > AWAY_STALE_MS) monitorStatus = "AWAY";
  }

  return {
    studentOnAssignmentId: plan.studentOnAssignmentId,
    attempt,
    answers,
    answeredCount,
    monitorStatus,
    status: submitted ? "REVIEWD" : "PENDDING",
    score: submitted ? sumScores(scores) : null,
    completedAt: submitted ? iso(submitAt) : null,
    events,
  };
}

/** True once any planned student has an attempt: questions can no longer change. */
export function isQuizClassLocked(input: QuizClassInput): boolean {
  return input.run.students.some(
    (plan) => simulateStudent(plan, input).attempt !== null,
  );
}
