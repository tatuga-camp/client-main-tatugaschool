import { test } from "node:test";
import assert from "node:assert/strict";
import type { AssignmentOnQuiz, QuizSettings } from "../interfaces";
import {
  answerId,
  gradeQuestion,
  isQuizClassLocked,
  planQuizRun,
  plannedAnswer,
  ruleRiskScore,
  simulateStudent,
  summarizeEvents,
  withDefaultQuizSettings,
  type DemoQuizRun,
  type QuizClassInput,
} from "./quizClass";

const PUBLISHED = Date.parse("2026-12-03T08:00:00.000Z");
const S = 1000;

function question(
  partial: Partial<AssignmentOnQuiz> & Pick<AssignmentOnQuiz, "id" | "type">,
): AssignmentOnQuiz {
  return {
    createAt: "",
    updateAt: "",
    order: 0,
    prompt: "Q",
    attachment: null,
    points: 1,
    options: [],
    blanks: [],
    assignmentId: "a".repeat(24),
    subjectId: "b".repeat(24),
    schoolId: "c".repeat(24),
    ...partial,
  };
}

const single = question({
  id: "q1",
  type: "SINGLE",
  order: 0,
  points: 1,
  options: [
    { id: "a", text: "A", imageUrl: null, isCorrect: true },
    { id: "b", text: "B", imageUrl: null, isCorrect: false },
  ],
});
const multiple = question({
  id: "q2",
  type: "MULTIPLE",
  order: 1,
  points: 2,
  options: [
    { id: "a", text: "A", imageUrl: null, isCorrect: true },
    { id: "b", text: "B", imageUrl: null, isCorrect: true },
    { id: "c", text: "C", imageUrl: null, isCorrect: true },
    { id: "d", text: "D", imageUrl: null, isCorrect: false },
  ],
});
const blanks = question({
  id: "q3",
  type: "FILL_BLANK",
  order: 2,
  points: 2,
  prompt: "{{x}} and {{y}}",
  blanks: [
    { id: "x", acceptedAnswers: ["Oxygen"] },
    { id: "y", acceptedAnswers: ["water"] },
  ],
});
const QUESTIONS = [single, multiple, blanks];

const ROWS = Array.from({ length: 10 }, (_, i) =>
  (i + 1).toString(16).padStart(24, "0"),
);

function run(testMode = false): DemoQuizRun {
  return planQuizRun({
    id: "f".repeat(24),
    assignmentId: "a".repeat(24),
    publishedAt: new Date(PUBLISHED).toISOString(),
    testMode,
    studentOnAssignmentIds: ROWS,
  });
}

function input(
  r: DemoQuizRun,
  seconds: number,
  settings: Partial<QuizSettings> = {},
): QuizClassInput {
  return {
    run: r,
    questions: QUESTIONS,
    settings: withDefaultQuizSettings(settings),
    now: PUBLISHED + seconds * S,
  };
}

const statuses = (r: DemoQuizRun, seconds: number, settings = {}) =>
  r.students.map((plan) => simulateStudent(plan, input(r, seconds, settings)).monitorStatus);

test("gradeQuestion follows the server: all-or-nothing vs partial", () => {
  const partialPick = { selectedOptionIds: ["a", "b"], blankAnswers: [] };
  assert.equal(gradeQuestion(multiple, partialPick, "ALL_OR_NOTHING"), 0);
  assert.equal(gradeQuestion(multiple, partialPick, "PARTIAL"), 1.33);
  const wrongPick = { selectedOptionIds: ["a", "d"], blankAnswers: [] };
  assert.equal(gradeQuestion(multiple, wrongPick, "PARTIAL"), 0);
  const halfBlanks = {
    selectedOptionIds: [],
    blankAnswers: [
      { blankId: "x", value: "  oxygen " },
      { blankId: "y", value: "x" },
    ],
  };
  assert.equal(gradeQuestion(blanks, halfBlanks, "PARTIAL"), 1);
  assert.equal(gradeQuestion(blanks, halfBlanks, "ALL_OR_NOTHING"), 0);
  assert.equal(gradeQuestion(single, { selectedOptionIds: ["a"], blankAnswers: [] }, "PARTIAL"), 1);
  assert.equal(gradeQuestion(single, null, "PARTIAL"), 0);
});

test("plannedAnswer: right answers score full points, wrong ones none", () => {
  for (const q of QUESTIONS) {
    assert.equal(gradeQuestion(q, plannedAnswer(q, "right"), "ALL_OR_NOTHING"), q.points, q.id);
    assert.equal(gradeQuestion(q, plannedAnswer(q, "wrong"), "PARTIAL"), 0, q.id);
  }
  const partial = plannedAnswer(multiple, "partial");
  assert.ok(gradeQuestion(multiple, partial, "PARTIAL") > 0);
  assert.equal(gradeQuestion(multiple, partial, "ALL_OR_NOTHING"), 0);
});

test("the risk rule and the summary match the server's", () => {
  const summary = summarizeEvents([
    { type: "HIDDEN", durationMs: null },
    { type: "VISIBLE", durationMs: 35_000 },
    { type: "VISIBLE", durationMs: 500 }, // under a second: not an exit
    { type: "PASTE_ATTEMPT", durationMs: null },
    { type: "TRANSLATE_DETECTED", durationMs: null },
  ]);
  assert.equal(summary.exitCount, 1);
  assert.equal(summary.totalAwayMs, 35_000);
  assert.equal(summary.pasteAttempts, 1);
  // 0 + 8.75 + 15 + 25 + 10 = 58.75 -> 59
  assert.equal(ruleRiskScore(summary), 59);
});

test("before anyone starts nothing is locked and every row is not started", () => {
  const r = run();
  assert.deepEqual(new Set(statuses(r, 0)), new Set(["NOT_STARTED"]));
  assert.equal(isQuizClassLocked(input(r, 0)), false);
  assert.equal(isQuizClassLocked(input(r, 3)), true);
});

test("the class moves from not started to answering to submitted within 90 s", () => {
  const r = run();
  const early = statuses(r, 10);
  assert.ok(early.includes("ANSWERING"));
  assert.ok(early.includes("NOT_STARTED"));
  const firstSubmit = [20, 25, 30].find((s) => statuses(r, s).includes("SUBMITTED"));
  assert.ok(firstSubmit !== undefined, "someone hands in within 30 s");
  const late = statuses(r, 90);
  assert.equal(late.filter((s) => s === "SUBMITTED").length, 8);
  assert.equal(late[9], "NOT_STARTED", "the last student never starts");
  assert.equal(late[8], "ANSWERING", "one student is still answering");
  assert.ok(!late.includes("AWAY"), "no one is away without test mode");
});

test("answers appear one by one, scores only after handing in", () => {
  const r = run();
  const plan = r.students[0];
  const started = simulateStudent(plan, input(r, plan.startAfterMs! / S + 0.5));
  assert.equal(started.monitorStatus, "ANSWERING");
  assert.equal(started.answeredCount, 0);
  assert.equal(started.answers.length, 0);
  assert.equal(started.score, null);
  assert.equal(started.status, "PENDDING");

  const midway = simulateStudent(
    plan,
    input(r, (plan.startAfterMs! + plan.answeringMs / 2) / S),
  );
  assert.ok(midway.answeredCount >= 1 && midway.answeredCount < 3);
  assert.ok(midway.answers.every((a) => a.score === null));

  const done = simulateStudent(plan, input(r, 90));
  assert.equal(done.status, "REVIEWD");
  assert.equal(done.answers.length, 3);
  assert.equal(done.answeredCount, 3);
  assert.ok(done.answers.every((a) => typeof a.score === "number"));
  assert.equal(
    done.score,
    done.answers.reduce((total, a) => total + (a.score ?? 0), 0),
  );
  assert.equal(done.completedAt, done.attempt?.submittedAt);
  assert.equal(done.answers[0].id, answerId(plan.studentOnAssignmentId, "q1"));
});

test("the scoring rule changes the totals of half-right answers", () => {
  const r = run();
  const totals = (mode: "ALL_OR_NOTHING" | "PARTIAL") =>
    r.students.map(
      (plan) => simulateStudent(plan, input(r, 90, { scoringMode: mode })).score ?? 0,
    );
  const strict = totals("ALL_OR_NOTHING");
  const partial = totals("PARTIAL");
  assert.ok(partial.every((score, i) => score >= strict[i]));
  assert.ok(partial.some((score, i) => score > strict[i]));
});

test("the same moment always gives the same picture (no randomness)", () => {
  const a = run();
  const b = run();
  assert.deepEqual(
    a.students.map((p) => simulateStudent(p, input(a, 37))),
    b.students.map((p) => simulateStudent(p, input(b, 37))),
  );
});

test("the shortest time limit (1 minute) still shows every status for most of 90 s", () => {
  const r = run();
  for (const seconds of [35, 50, 65, 80, 89]) {
    const at = statuses(r, seconds, { timeLimitMinutes: 1 });
    assert.equal(at[8], "ANSWERING", `slow student at ${seconds} s`);
    assert.equal(at[9], "NOT_STARTED");
  }
  assert.ok(statuses(r, 65, { timeLimitMinutes: 1 }).includes("SUBMITTED"));
});

test("nobody starts before the quiz's begin date", () => {
  const r = run();
  const later = (seconds: number): QuizClassInput => ({
    ...input(r, seconds),
    beginDate: new Date(PUBLISHED + 600 * S).toISOString(),
  });
  assert.deepEqual(
    new Set(r.students.map((p) => simulateStudent(p, later(590)).monitorStatus)),
    new Set(["NOT_STARTED"]),
  );
  assert.equal(isQuizClassLocked(later(599)), false);
  // From the begin date on, the same picture as an unscheduled quiz, 600 s later.
  for (const seconds of [10, 40, 90]) {
    assert.deepEqual(
      r.students.map((p) => simulateStudent(p, later(600 + seconds)).monitorStatus),
      statuses(r, seconds),
    );
  }
  const first = simulateStudent(r.students[0], later(690));
  assert.equal(
    first.attempt?.startedAt,
    new Date(PUBLISHED + 600 * S + r.students[0].startAfterMs!).toISOString(),
  );
  // A begin date before publishing changes nothing.
  const earlier: QuizClassInput = {
    ...input(r, 40),
    beginDate: new Date(PUBLISHED - 3600 * S).toISOString(),
  };
  assert.deepEqual(
    r.students.map((p) => simulateStudent(p, earlier)),
    r.students.map((p) => simulateStudent(p, input(r, 40))),
  );
});

test("a time limit hands in a slow student at the deadline", () => {
  const r = run();
  const slow = r.students[8];
  const before = simulateStudent(slow, input(r, 89, { timeLimitMinutes: 1 }));
  assert.equal(before.monitorStatus, "ANSWERING");
  assert.ok(before.attempt?.deadlineAt);
  const after = simulateStudent(slow, input(r, 91, { timeLimitMinutes: 1 }));
  assert.equal(after.monitorStatus, "SUBMITTED");
  assert.equal(after.attempt?.submittedAt, after.attempt?.deadlineAt);
  assert.equal(after.answers.length, 3, "unanswered questions get an empty answer");
  assert.ok(after.answers.some((a) => a.score === 0 && a.selectedOptionIds.length === 0 && a.blankAnswers.length === 0));
});

test("test mode: one student wanders off, shows as away with events and a risk", () => {
  const r = run(true);
  const wanders = r.students[7];
  assert.ok(wanders.events.length > 0);
  const away = simulateStudent(wanders, input(r, 30, { testMode: true }));
  assert.equal(away.monitorStatus, "AWAY");
  const back = simulateStudent(wanders, input(r, 55, { testMode: true }));
  assert.equal(back.monitorStatus, "ANSWERING");
  const end = simulateStudent(wanders, input(r, 90, { testMode: true }));
  assert.equal(end.monitorStatus, "AWAY");
  assert.ok((end.attempt?.riskScore ?? 0) >= 60, "high risk by the end");
  assert.ok(end.events.some((e) => e.type === "PASTE_ATTEMPT"));
  const late = statuses(r, 90, { testMode: true });
  assert.ok(late.includes("SUBMITTED") && late.includes("ANSWERING") && late.includes("NOT_STARTED"));
  // With test mode turned off afterwards, nobody shows as away.
  assert.ok(!statuses(r, 90, { testMode: false }).includes("AWAY"));
});

test("without test mode at publishing there are no integrity events", () => {
  const r = run(false);
  assert.ok(r.students.every((plan) => plan.events.length === 0));
  const end = simulateStudent(r.students[0], input(r, 90, { testMode: true }));
  assert.equal(end.attempt?.riskScore, 0);
});

test("overrides replace a question's score; a reset clears the attempt for good", () => {
  const r = run();
  const plan = { ...r.students[0], overrides: [{ questionId: "q1", score: 0.5 }] };
  const graded = simulateStudent(plan, input(r, 90));
  const q1 = graded.answers.find((a) => a.assignmentOnQuizId === "q1");
  assert.equal(q1?.score, 0.5);
  assert.equal(q1?.teacherOverridden, true);
  const reset = {
    ...r.students[0],
    resetAt: new Date(PUBLISHED + 60 * S).toISOString(),
  };
  const cleared = simulateStudent(reset, input(r, 90));
  assert.equal(cleared.attempt, null);
  assert.equal(cleared.monitorStatus, "NOT_STARTED");
  assert.equal(cleared.score, null);
});

test("a small class still shows a start; one or two students all hand in", () => {
  const r = planQuizRun({
    id: "f".repeat(24),
    assignmentId: "a".repeat(24),
    publishedAt: new Date(PUBLISHED).toISOString(),
    testMode: true,
    studentOnAssignmentIds: ROWS.slice(0, 2),
  });
  assert.deepEqual(statuses(r, 90), ["SUBMITTED", "SUBMITTED"]);
  const empty = planQuizRun({ ...r, testMode: false, studentOnAssignmentIds: [] });
  assert.equal(isQuizClassLocked(input(empty, 90)), false);
});
