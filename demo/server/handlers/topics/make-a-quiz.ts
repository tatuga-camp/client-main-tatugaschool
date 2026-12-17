// Fake-server routes owned by topic "make-a-quiz". Registered last
// (demo/server/router.ts). Routes are global: they answer in every topic's
// demo, so every handler works on any store.
//
// Owns the quiz routes of services/quiz.ts: questions (list, create, update,
// delete, reorder), the monitor, a student's review, score override, reset
// and the AI generation read (always "no job"). Each mirrors
// servers/server-main-tatugaschool/src/quiz (quiz.service.ts,
// quiz-monitor.service.ts, question-shape.ts, quiz-access.ts): the same checks
// in the same order, the same messages.
//
// The students taking a published quiz are simulated (demo/quizClass.ts):
// their attempts are computed from the time since publishing whenever the
// monitor or a review is asked for, and written back to their
// StudentOnAssignment rows so the rest of the app sees the same scores.
//
// It also wraps two routes of topic "assign-and-grade":
// - POST /v1/assignments creates a Quiz in this topic only (elsewhere that
//   route still answers "Not available in the demo" for one);
// - PATCH /v1/assignments keeps quiz settings and starts the simulated class
//   when a quiz is first published.
//
// Left unregistered ("Not available in the demo"): AI generation (POST),
// duplicate, and question attachments (any attachment or image URL is
// refused here, since uploads are not available either).

import type {
  Assignment,
  AssignmentOnQuiz,
  QuizBlank,
  QuizGenerationView,
  QuizMonitorRow,
  QuizMonitorView,
  QuizOption,
  QuizQuestionInput,
  QuizQuestionType,
  QuizReviewView,
  QuizScoringMode,
  QuizSettings,
  StudentOnAssignment,
  Subject,
} from "../../../../interfaces";
// Type-only: the services load axios and the API client at run time.
import type {
  CreateQuizQuestionService,
  GetQuizMonitorService,
  GetQuizQuestionsService,
  GetQuizReviewService,
  OverrideQuizScoreService,
  ResetQuizAttemptService,
} from "../../../../services/quiz";
import type {
  RequestCreateAssignmentService,
  RequestUpdateAssignmentService,
} from "../../../../services/assignments";
import { compareStudentNumber } from "../../../../utils/studentRoster";
import { getDemoTopic } from "../../../mode";
import {
  DemoQuizRun,
  planQuizRun,
  simulateStudent,
  SimulatedStudent,
  sumScores,
  withDefaultQuizSettings,
} from "../../../quizClass";
import type { DemoStore } from "../../../store";
import type { DemoHandler, DemoResponse, RouteFn } from "../../router";
import {
  badRequest,
  bodyOf,
  created,
  forbidden,
  newDemoId,
  notFound,
  ok,
  timestamp,
  unavailable,
} from "../../responses";
import { registerAssignAndGradeRoutes } from "./assign-and-grade";

// What each service resolves with, so the handlers are checked against it.
type Resolved<F extends (...args: never[]) => Promise<unknown>> = Awaited<
  ReturnType<F>
>;

// ---- Messages the real server sends -------------------------------------

const ASSIGNMENT_NOT_FOUND = "Assignment not found";
const NOT_A_QUIZ = "Assignment is not a quiz";
const SUBJECT_NOT_FOUND = "Subject Not Found";
const SUBJECT_LOCKED = "Subject is locked. Cannot make any changes!";
const SUBJECT_ARCHIVED = "Subject is archived. It is read-only.";
const QUESTION_NOT_FOUND = "Question not found";
const STUDENT_WORK_NOT_FOUND = "Student work not found";
const ANSWER_NOT_FOUND = "Answer not found";
const QUIZ_FULL = "this quiz is full of questions";
const REORDER_MISMATCH =
  "ids must contain every question of this quiz exactly once";

/** src/common/limits.ts COUNT_LIMIT.QUESTIONS_PER_QUIZ */
const QUESTIONS_PER_QUIZ = 500;
/** src/quiz/quiz-generation.util.ts QUIZ_GEN_LIMITS */
const QUIZ_GEN_LIMITS = { FREE: 5, BASIC: 20, PREMIUM: 300, ENTERPRISE: 2000 };

const QUIZ_ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;
const BLANK_TOKEN = /\{\{([A-Za-z0-9_-]{1,32})\}\}/g;
const MONGO_ID = /^[0-9a-f]{24}$/;
const QUESTION_TYPES: readonly QuizQuestionType[] = [
  "SINGLE",
  "MULTIPLE",
  "FILL_BLANK",
];
const SCORING_MODES: readonly QuizScoringMode[] = ["ALL_OR_NOTHING", "PARTIAL"];

function conflict(message: string): DemoResponse {
  return { status: 409, data: { message, error: "Conflict", statusCode: 409 } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// ---- Store reads shared with the topic's steps --------------------------

function findSubject(store: DemoStore, id: string | undefined): Subject | undefined {
  return store.subjects.find((subject) => subject.id === id);
}

/** A quiz while it and its subject exist. */
export function findQuiz(
  store: DemoStore,
  assignmentId: string | undefined,
): Assignment | undefined {
  const assignment = store.assignments.find((a) => a.id === assignmentId);
  if (!assignment || assignment.type !== "Quiz") return undefined;
  return findSubject(store, assignment.subjectId) ? assignment : undefined;
}

/** Every quiz whose subject still exists. */
export function liveQuizzes(store: DemoStore): Assignment[] {
  return store.assignments.filter((a) => !!findQuiz(store, a.id));
}

/** A quiz's questions, in order. */
export function questionsOf(
  store: DemoStore,
  assignmentId: string,
): AssignmentOnQuiz[] {
  return (store.quizQuestions ?? [])
    .filter((question) => question.assignmentId === assignmentId)
    .sort((a, b) => a.order - b.order);
}

export function runOf(
  store: DemoStore,
  assignmentId: string,
): DemoQuizRun | undefined {
  return (store.quizRuns ?? []).find((run) => run.assignmentId === assignmentId);
}

/** The assigned rows of a quiz whose student is still enrolled, in roster order. */
function assignedRows(
  store: DemoStore,
  assignmentId: string,
): StudentOnAssignment[] {
  const enrolled = new Set(store.studentOnSubjects.map((row) => row.id));
  return store.studentOnAssignments
    .filter(
      (row) =>
        row.assignmentId === assignmentId &&
        row.isAssigned &&
        enrolled.has(row.studentOnSubjectId),
    )
    .sort((a, b) => compareStudentNumber(a.number, b.number));
}

/** Each planned student of the quiz at `now`, by StudentOnAssignment id. */
export function simulateQuiz(
  store: DemoStore,
  quiz: Assignment,
  now: number,
): Map<string, SimulatedStudent> {
  const out = new Map<string, SimulatedStudent>();
  const run = runOf(store, quiz.id);
  if (!run) return out;
  const input = {
    run,
    questions: questionsOf(store, quiz.id),
    settings: quiz.quizSettings,
    dueDate: quiz.dueDate ?? null,
    beginDate: quiz.beginDate ?? null,
    now,
  };
  for (const plan of run.students) {
    out.set(plan.studentOnAssignmentId, simulateStudent(plan, input));
  }
  return out;
}

/** quiz-access.ts isQuizLocked: any student (assigned or not) has an attempt. */
export function isQuizLockedAt(
  store: DemoStore,
  quiz: Assignment,
  now: number,
): boolean {
  const simulated = Array.from(simulateQuiz(store, quiz, now).values());
  if (simulated.some((student) => student.attempt !== null)) return true;
  return store.studentOnAssignments.some(
    (row) =>
      row.assignmentId === quiz.id &&
      !runOf(store, quiz.id)?.students.some(
        (plan) => plan.studentOnAssignmentId === row.id,
      ) &&
      !!row.quizAttempt,
  );
}

/**
 * Writes the simulated attempts onto the StudentOnAssignment rows, as the
 * real server's start, autosave and finalize would have.
 */
function syncStudentWork(store: DemoStore, quiz: Assignment, now: number): void {
  const simulated = simulateQuiz(store, quiz, now);
  for (const row of store.studentOnAssignments) {
    if (row.assignmentId !== quiz.id) continue;
    const student = simulated.get(row.id);
    if (!student) continue;
    if (!student.attempt) {
      if (row.quizAttempt) {
        delete row.quizAttempt;
        row.status = "PENDDING";
        row.score = null as unknown as number;
        row.completedAt = null as unknown as string;
      }
      continue;
    }
    row.quizAttempt = student.attempt;
    row.status = student.status;
    row.score = student.score as number;
    // Not handed in: null, as the server keeps it.
    row.completedAt = student.completedAt as string;
  }
}

// ---- Access and edit guards ----------------------------------------------

/** quiz-access.ts teacherAssignment. */
function teacherQuiz(
  store: DemoStore,
  assignmentId: string | undefined,
): { quiz: Assignment } | { error: DemoResponse } {
  const assignment = store.assignments.find((a) => a.id === assignmentId);
  const subject = assignment && findSubject(store, assignment.subjectId);
  if (!assignment || !subject) return { error: notFound(ASSIGNMENT_NOT_FOUND) };
  if (assignment.type !== "Quiz") return { error: badRequest(NOT_A_QUIZ) };
  return { quiz: assignment };
}

/** quiz.service.ts assertEditable. */
function notEditable(
  store: DemoStore,
  quiz: Assignment,
  now: number,
): DemoResponse | null {
  const subject = findSubject(store, quiz.subjectId);
  if (subject?.isLocked === true) return forbidden(SUBJECT_LOCKED);
  if (subject?.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
  if (isQuizLockedAt(store, quiz, now)) return conflict("QUIZ_LOCKED");
  return null;
}

/** quiz-max-score.ts syncQuizMaxScore. */
function syncMaxScore(store: DemoStore, quiz: Assignment): void {
  quiz.maxScore = questionsOf(store, quiz.id).reduce(
    (total, question) => total + question.points,
    0,
  );
  quiz.updateAt = timestamp();
}

// ---- Question input (the DTOs, then question-shape.ts) ----------------------

type QuestionFields = Partial<QuizQuestionInput> & {
  imageUrl?: unknown;
  assignmentId?: unknown;
};

/** class-validator checks of CreateQuizQuestionDto / UpdateQuizQuestionDto. */
function invalidQuestionFields(
  data: QuestionFields,
  partial: boolean,
): DemoResponse | null {
  const has = (key: keyof QuestionFields) => data[key] !== undefined;
  if (!partial || has("type")) {
    if (!QUESTION_TYPES.includes(data.type as QuizQuestionType)) {
      return badRequest(
        `type must be one of the following values: ${QUESTION_TYPES.join(", ")}`,
      );
    }
  }
  if (!partial || has("prompt")) {
    if (typeof data.prompt !== "string") return badRequest("prompt must be a string");
    if (data.prompt === "") return badRequest("prompt should not be empty");
    if (data.prompt.length > 5000) {
      return badRequest("prompt must be shorter than or equal to 5000 characters");
    }
  }
  if (!partial || has("points")) {
    const points = data.points;
    if (typeof points !== "number" || !Number.isFinite(points)) {
      return badRequest(
        "points must be a number conforming to the specified constraints",
      );
    }
    if (points < 0) return badRequest("points must not be less than 0");
    if (points > 1000) return badRequest("points must not be greater than 1000");
  }
  if (!partial || has("options")) {
    const options = data.options as unknown;
    if (!Array.isArray(options)) return badRequest("options must be an array");
    if (options.length > 20) {
      return badRequest("options must contain no more than 20 elements");
    }
    for (const option of options) {
      if (
        !isRecord(option) ||
        typeof option.id !== "string" ||
        !QUIZ_ID_PATTERN.test(option.id) ||
        typeof option.text !== "string" ||
        option.text.length > 1000 ||
        typeof option.isCorrect !== "boolean"
      ) {
        return badRequest("options must be valid options");
      }
      if (option.imageUrl !== undefined && option.imageUrl !== null) {
        // Option images are uploads.
        return unavailable();
      }
    }
  }
  if (!partial || has("blanks")) {
    const blanks = data.blanks as unknown;
    if (!Array.isArray(blanks)) return badRequest("blanks must be an array");
    if (blanks.length > 20) {
      return badRequest("blanks must contain no more than 20 elements");
    }
    for (const blank of blanks) {
      if (
        !isRecord(blank) ||
        typeof blank.id !== "string" ||
        !QUIZ_ID_PATTERN.test(blank.id) ||
        !Array.isArray(blank.acceptedAnswers) ||
        blank.acceptedAnswers.length < 1 ||
        blank.acceptedAnswers.length > 20 ||
        !blank.acceptedAnswers.every(
          (answer) => typeof answer === "string" && answer.length <= 200,
        )
      ) {
        return badRequest("blanks must be valid blanks");
      }
    }
  }
  // Attachments and the old image field point at uploaded files.
  if (
    (data.attachment !== undefined && data.attachment !== null) ||
    (data.imageUrl !== undefined && data.imageUrl !== null)
  ) {
    return unavailable();
  }
  return null;
}

type ShapeInput = {
  type: QuizQuestionType;
  prompt: string;
  options: { id: string; text: string; imageUrl?: string | null; isCorrect: boolean }[];
  blanks: { id: string; acceptedAnswers: string[] }[];
};

/** question-shape.ts validateQuestionShape. */
export function validateQuestionShape(input: ShapeInput): string | null {
  if (!input.prompt.trim()) return "Prompt is required";
  if (input.type === "FILL_BLANK") {
    if (input.options.length > 0) {
      return "Fill-in-the-blank questions cannot have options";
    }
    if (input.blanks.length === 0) {
      return "Fill-in-the-blank questions need at least one blank";
    }
    const ids = new Set<string>();
    for (const blank of input.blanks) {
      if (!QUIZ_ID_PATTERN.test(blank.id)) return `Invalid blank id ${blank.id}`;
      if (ids.has(blank.id)) return `Duplicate blank id ${blank.id}`;
      ids.add(blank.id);
      if (!blank.acceptedAnswers.some((a) => a.trim().length > 0)) {
        return `Blank ${blank.id} needs at least one accepted answer`;
      }
    }
    const tokens = new Set(
      Array.from(input.prompt.matchAll(new RegExp(BLANK_TOKEN.source, "g"))).map(
        (m) => m[1],
      ),
    );
    for (const id of Array.from(ids)) {
      if (!tokens.has(id)) return `Blank ${id} is missing from the prompt`;
    }
    for (const token of Array.from(tokens)) {
      if (!ids.has(token)) return `Prompt token ${token} has no matching blank`;
    }
    return null;
  }
  if (input.blanks.length > 0) return "Choice questions cannot have blanks";
  if (input.options.length < 2) return "Choice questions need at least 2 options";
  const ids = new Set<string>();
  for (const option of input.options) {
    if (!QUIZ_ID_PATTERN.test(option.id)) return `Invalid option id ${option.id}`;
    if (ids.has(option.id)) return `Duplicate option id ${option.id}`;
    ids.add(option.id);
    if (!option.text.trim() && !option.imageUrl) {
      return "Option text or image is required";
    }
  }
  const correct = input.options.filter((o) => o.isCorrect).length;
  if (input.type === "SINGLE" && correct !== 1) {
    return "Single-answer questions need exactly one correct option";
  }
  if (input.type === "MULTIPLE" && correct < 1) {
    return "Multiple-answer questions need at least one correct option";
  }
  return null;
}

function toQuizOption(option: ShapeInput["options"][number]): QuizOption {
  return {
    id: option.id,
    text: option.text.trim(),
    imageUrl: option.imageUrl ?? null,
    isCorrect: option.isCorrect,
  };
}

function toQuizBlank(blank: ShapeInput["blanks"][number]): QuizBlank {
  return {
    id: blank.id,
    acceptedAnswers: blank.acceptedAnswers.map((a) => a.trim()).filter(Boolean),
  };
}

/** QuizSettingsDto checks; null when fine. */
function invalidQuizSettings(value: unknown): DemoResponse | null {
  if (value === undefined) return null;
  if (!isRecord(value)) return badRequest("quizSettings must be an object");
  if (
    value.scoringMode !== undefined &&
    !SCORING_MODES.includes(value.scoringMode as QuizScoringMode)
  ) {
    return badRequest(
      `quizSettings.scoringMode must be one of the following values: ${SCORING_MODES.join(", ")}`,
    );
  }
  const limit = value.timeLimitMinutes;
  if (limit !== undefined && limit !== null) {
    if (typeof limit !== "number" || !Number.isInteger(limit)) {
      return badRequest("quizSettings.timeLimitMinutes must be an integer number");
    }
    if (limit < 1) {
      return badRequest("quizSettings.timeLimitMinutes must not be less than 1");
    }
    if (limit > 600) {
      return badRequest("quizSettings.timeLimitMinutes must not be greater than 600");
    }
  }
  if (
    value.passPercent !== undefined &&
    value.passPercent !== null &&
    !(
      Number.isInteger(value.passPercent) &&
      Number(value.passPercent) >= 1 &&
      Number(value.passPercent) <= 100
    )
  ) {
    return badRequest("quizSettings.passPercent must be between 1 and 100");
  }
  for (const key of [
    "shuffleQuestions",
    "shuffleOptions",
    "testMode",
    "showAnswersAfterSubmit",
  ]) {
    if (value[key] !== undefined && typeof value[key] !== "boolean") {
      return badRequest(`quizSettings.${key} must be a boolean value`);
    }
  }
  return null;
}

// ---- Routes ---------------------------------------------------------------

export function registerMakeAQuizRoutes(route: RouteFn): void {
  registerAssignmentWrappers(route);
  registerQuestionRoutes(route);
  registerMonitorRoutes(route);
}

/** The handlers topic "assign-and-grade" registers, to hand requests on to. */
function assignAndGradeHandler(method: "POST" | "PATCH", pattern: string): DemoHandler {
  let found: DemoHandler | undefined;
  registerAssignAndGradeRoutes((m, p, handler) => {
    if (m === method && p === pattern) found = handler;
  });
  if (!found) throw new Error(`assign-and-grade has no ${method} ${pattern}`);
  return found;
}

function registerAssignmentWrappers(route: RouteFn): void {
  const createAssignment = assignAndGradeHandler("POST", "/v1/assignments");
  const updateAssignment = assignAndGradeHandler("PATCH", "/v1/assignments");

  // services/assignments.ts CreateAssignmentService, type Quiz
  // (src/assignment/assignment.service.ts createAssignment: maxScore 0, kept
  // in step with the questions' points; default quiz settings).
  route("POST", "/v1/assignments", (req, params, store) => {
    const input = bodyOf<RequestCreateAssignmentService>(req.body);
    if (input.type !== "Quiz" || getDemoTopic() !== "make-a-quiz") {
      return createAssignment(req, params, store);
    }
    const settingsError = invalidQuizSettings(input.quizSettings);
    if (settingsError) return settingsError;
    // Every other field is checked and stored exactly as for an assignment
    // (the same DTO), then the record becomes the quiz the server would make.
    const response = createAssignment(
      { ...req, body: { ...input, type: "Assignment", maxScore: 1 } },
      params,
      store,
    );
    if (response.status !== 201) return response;
    const made = response.data as Assignment;
    const quiz = store.assignments.find((a) => a.id === made.id);
    if (!quiz) return response;
    quiz.type = "Quiz";
    quiz.maxScore = 0;
    quiz.quizSettings = withDefaultQuizSettings(input.quizSettings);
    const data: Assignment = quiz;
    return created(data);
  });

  // services/assignments.ts UpdateAssignmentService. For a quiz the server
  // merges quizSettings into what is stored; the demo also starts the class
  // the first time the quiz is published.
  route("PATCH", "/v1/assignments", (req, params, store) => {
    const input = bodyOf<RequestUpdateAssignmentService>(req.body);
    const before = store.assignments.find(
      (a) => isRecord(input.query) && a.id === input.query.assignmentId,
    );
    if (!before || before.type !== "Quiz") {
      return updateAssignment(req, params, store);
    }
    const patch: Record<string, unknown> = isRecord(input.data) ? input.data : {};
    const settingsError = invalidQuizSettings(patch.quizSettings);
    if (settingsError) return settingsError;
    const wasPublished = before.status === "Published";
    const response = updateAssignment(req, params, store);
    if (response.status < 200 || response.status >= 300) return response;
    const quiz = store.assignments.find((a) => a.id === before.id);
    if (!quiz) return response;
    if (isRecord(patch.quizSettings)) {
      quiz.quizSettings = withDefaultQuizSettings(
        quiz.quizSettings,
        patch.quizSettings as Partial<QuizSettings>,
      );
    }
    if (!wasPublished && quiz.status === "Published" && !runOf(store, quiz.id)) {
      store.quizRuns = [
        ...(store.quizRuns ?? []),
        planQuizRun({
          id: newDemoId(),
          assignmentId: quiz.id,
          publishedAt: new Date().toISOString(),
          testMode: withDefaultQuizSettings(quiz.quizSettings).testMode,
          studentOnAssignmentIds: assignedRows(store, quiz.id).map((row) => row.id),
        }),
      ];
    }
    const data: Assignment = quiz;
    return ok(data);
  });
}

function registerQuestionRoutes(route: RouteFn): void {
  // services/quiz.ts GetQuizQuestionsService
  route(
    "GET",
    "/v1/quiz/assignment/:assignmentId/questions",
    (_req, params, store) => {
      const access = teacherQuiz(store, params.assignmentId);
      if ("error" in access) return access.error;
      const data: Resolved<typeof GetQuizQuestionsService> = questionsOf(
        store,
        access.quiz.id,
      );
      return ok(data);
    },
  );

  // services/quiz.ts CreateQuizQuestionService (quiz.service.ts createQuestion)
  route("POST", "/v1/quiz/questions", (req, _params, store) => {
    const input = bodyOf<QuestionFields>(req.body);
    if (typeof input.assignmentId !== "string" || input.assignmentId === "") {
      return badRequest("assignmentId should not be empty");
    }
    if (!MONGO_ID.test(input.assignmentId)) {
      return badRequest("assignmentId must be a mongodb id");
    }
    const invalid = invalidQuestionFields(input, false);
    if (invalid) return invalid;
    const fields = input as QuestionFields & ShapeInput & { points: number };
    const access = teacherQuiz(store, input.assignmentId);
    if ("error" in access) return access.error;
    const quiz = access.quiz;
    const now = Date.now();
    const blocked = notEditable(store, quiz, now);
    if (blocked) return blocked;
    const shapeError = validateQuestionShape(fields);
    if (shapeError) return badRequest(shapeError);
    const existing = questionsOf(store, quiz.id);
    if (existing.length >= QUESTIONS_PER_QUIZ) return badRequest(QUIZ_FULL);
    const at = timestamp() as unknown as string;
    const question: AssignmentOnQuiz = {
      id: newDemoId(),
      createAt: at,
      updateAt: at,
      order: (existing[existing.length - 1]?.order ?? -1) + 1,
      type: fields.type,
      prompt: fields.prompt,
      attachment: null,
      points: fields.points,
      options: fields.options.map(toQuizOption),
      blanks: fields.blanks.map(toQuizBlank),
      assignmentId: quiz.id,
      subjectId: quiz.subjectId,
      schoolId: quiz.schoolId,
    };
    store.quizQuestions = [...(store.quizQuestions ?? []), question];
    syncMaxScore(store, quiz);
    const data: Resolved<typeof CreateQuizQuestionService> = question;
    return created(data);
  });

  // services/quiz.ts UpdateQuizQuestionService (quiz.service.ts updateQuestion)
  route("PATCH", "/v1/quiz/questions/:id", (req, params, store) => {
    const input = bodyOf<QuestionFields>(req.body);
    const invalid = invalidQuestionFields(input, true);
    if (invalid) return invalid;
    const existing = (store.quizQuestions ?? []).find((q) => q.id === params.id);
    if (!existing) return notFound(QUESTION_NOT_FOUND);
    const access = teacherQuiz(store, existing.assignmentId);
    if ("error" in access) return access.error;
    const quiz = access.quiz;
    const blocked = notEditable(store, quiz, Date.now());
    if (blocked) return blocked;
    const shapeError = validateQuestionShape({
      type: input.type ?? existing.type,
      prompt: input.prompt ?? existing.prompt,
      options: input.options ?? existing.options,
      blanks: input.blanks ?? existing.blanks,
    });
    if (shapeError) return badRequest(shapeError);
    if (input.type !== undefined) existing.type = input.type;
    if (input.prompt !== undefined) existing.prompt = input.prompt;
    if (input.points !== undefined) existing.points = input.points;
    if (input.options !== undefined) existing.options = input.options.map(toQuizOption);
    if (input.blanks !== undefined) existing.blanks = input.blanks.map(toQuizBlank);
    existing.updateAt = timestamp() as unknown as string;
    if (input.points !== undefined) syncMaxScore(store, quiz);
    const data: AssignmentOnQuiz = existing;
    return ok(data);
  });

  // services/quiz.ts DeleteQuizQuestionService (quiz.service.ts deleteQuestion)
  route("DELETE", "/v1/quiz/questions/:id", (_req, params, store) => {
    const existing = (store.quizQuestions ?? []).find((q) => q.id === params.id);
    if (!existing) return notFound(QUESTION_NOT_FOUND);
    const access = teacherQuiz(store, existing.assignmentId);
    if ("error" in access) return access.error;
    const blocked = notEditable(store, access.quiz, Date.now());
    if (blocked) return blocked;
    store.quizQuestions = store.quizQuestions.filter((q) => q.id !== existing.id);
    syncMaxScore(store, access.quiz);
    const data: AssignmentOnQuiz = existing;
    return ok(data);
  });

  // services/quiz.ts ReorderQuizQuestionsService (quiz.service.ts reorder)
  route(
    "PATCH",
    "/v1/quiz/assignment/:assignmentId/reorder",
    (req, params, store) => {
      const { ids } = bodyOf<{ ids: string[] }>(req.body);
      if (!Array.isArray(ids) || ids.length < 1) {
        return badRequest("ids must contain at least 1 elements");
      }
      if (!ids.every((id) => typeof id === "string" && MONGO_ID.test(id))) {
        return badRequest("each value in ids must be a mongodb id");
      }
      if (ids.length > QUESTIONS_PER_QUIZ) {
        return badRequest(`ids must contain no more than ${QUESTIONS_PER_QUIZ} elements`);
      }
      const access = teacherQuiz(store, params.assignmentId);
      if ("error" in access) return access.error;
      const blocked = notEditable(store, access.quiz, Date.now());
      if (blocked) return blocked;
      const existing = new Set(questionsOf(store, access.quiz.id).map((q) => q.id));
      const unique = new Set(ids);
      if (
        unique.size !== ids.length ||
        unique.size !== existing.size ||
        ids.some((id) => !existing.has(id))
      ) {
        return badRequest(REORDER_MISMATCH);
      }
      for (const question of store.quizQuestions) {
        const index = ids.indexOf(question.id);
        if (index >= 0) question.order = index;
      }
      const data: AssignmentOnQuiz[] = questionsOf(store, access.quiz.id);
      return ok(data);
    },
  );

  // services/quiz.ts GetQuizGenerationService: the demo has no AI, so never a job.
  route(
    "GET",
    "/v1/quiz/assignment/:assignmentId/generation",
    (_req, params, store) => {
      const access = teacherQuiz(store, params.assignmentId);
      if ("error" in access) return access.error;
      const plan = store.school.plan;
      const data: QuizGenerationView = {
        job: null,
        usage: { used: 0, limit: QUIZ_GEN_LIMITS[plan] ?? QUIZ_GEN_LIMITS.FREE, plan },
      };
      return ok(data);
    },
  );
}

function registerMonitorRoutes(route: RouteFn): void {
  // services/quiz.ts GetQuizMonitorService (quiz-monitor.service.ts getMonitor)
  route(
    "GET",
    "/v1/quiz/assignment/:assignmentId/monitor",
    (_req, params, store) => {
      const access = teacherQuiz(store, params.assignmentId);
      if ("error" in access) return access.error;
      const quiz = access.quiz;
      const now = Date.now();
      syncStudentWork(store, quiz, now);
      const settings = withDefaultQuizSettings(quiz.quizSettings);
      const simulated = simulateQuiz(store, quiz, now);
      const questionCount = questionsOf(store, quiz.id).length;
      const rows: QuizMonitorRow[] = assignedRows(store, quiz.id).map((row) => {
        const student = simulated.get(row.id);
        const attempt = student?.attempt ?? row.quizAttempt ?? null;
        const test = settings.testMode;
        return {
          studentOnAssignmentId: row.id,
          studentId: row.studentId,
          title: row.title,
          firstName: row.firstName,
          lastName: row.lastName,
          number: row.number,
          photo: row.photo,
          blurHash: row.blurHash ?? null,
          status:
            student?.monitorStatus ??
            (!attempt ? "NOT_STARTED" : attempt.submittedAt ? "SUBMITTED" : "ANSWERING"),
          answeredCount: student?.answeredCount ?? 0,
          questionCount,
          startedAt: attempt?.startedAt ?? null,
          submittedAt: attempt?.submittedAt ?? null,
          lastSeenAt: attempt?.lastSeenAt ?? null,
          score: row.score ?? null,
          integritySummary: test ? (attempt?.integritySummary ?? null) : null,
          riskScore: test ? (attempt?.riskScore ?? null) : null,
          riskSource: test ? (attempt?.riskSource ?? null) : null,
          riskPattern: test ? (attempt?.riskPattern ?? null) : null,
          riskConfidence: test ? (attempt?.riskConfidence ?? null) : null,
        };
      });
      const data: Resolved<typeof GetQuizMonitorService> = {
        assignmentId: quiz.id,
        testMode: settings.testMode,
        locked: isQuizLockedAt(store, quiz, now),
        questionCount,
        serverNow: new Date(now).toISOString(),
        rows,
      } satisfies QuizMonitorView;
      return ok(data);
    },
  );

  // services/quiz.ts GetQuizReviewService (quiz-monitor.service.ts getReview)
  route(
    "GET",
    "/v1/quiz/student-on-assignment/:id/review",
    (_req, params, store) => {
      const row = store.studentOnAssignments.find((r) => r.id === params.id);
      if (!row) return notFound(STUDENT_WORK_NOT_FOUND);
      const access = teacherQuiz(store, row.assignmentId);
      if ("error" in access) return access.error;
      const quiz = access.quiz;
      const now = Date.now();
      syncStudentWork(store, quiz, now);
      const settings = withDefaultQuizSettings(quiz.quizSettings);
      const student = simulateQuiz(store, quiz, now).get(row.id);
      const answers = new Map(
        (student?.answers ?? []).map((answer) => [answer.assignmentOnQuizId, answer]),
      );
      const data: Resolved<typeof GetQuizReviewService> = {
        studentOnAssignment: {
          ...row,
          score: row.score ?? null,
          quizAttempt: row.quizAttempt ?? null,
        },
        maxScore: quiz.maxScore ?? null,
        scoringMode: settings.scoringMode,
        testMode: settings.testMode,
        items: questionsOf(store, quiz.id).map((question) => ({
          question,
          answer: answers.get(question.id) ?? null,
        })),
        events: student?.events ?? [],
      } satisfies QuizReviewView;
      return ok(data);
    },
  );

  // services/quiz.ts OverrideQuizScoreService (quiz-monitor.service.ts overrideScore)
  route("PATCH", "/v1/quiz/student-on-quiz/:id/score", (req, params, store) => {
    const { score } = bodyOf<{ score: number }>(req.body);
    if (typeof score !== "number" || !Number.isFinite(score)) {
      return badRequest("score must be a number conforming to the specified constraints");
    }
    if (score < 0) return badRequest("score must not be less than 0");
    const now = Date.now();
    // Find the answer among every simulated class.
    for (const run of store.quizRuns ?? []) {
      const quiz = findQuiz(store, run.assignmentId);
      if (!quiz) continue;
      const simulated = simulateQuiz(store, quiz, now);
      for (const plan of run.students) {
        const answer = simulated
          .get(plan.studentOnAssignmentId)
          ?.answers.find((a) => a.id === params.id);
        if (!answer) continue;
        const row = store.studentOnAssignments.find(
          (r) => r.id === plan.studentOnAssignmentId,
        );
        if (!row) return notFound(STUDENT_WORK_NOT_FOUND);
        const subject = findSubject(store, row.subjectId);
        if (subject?.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
        const student = simulated.get(plan.studentOnAssignmentId);
        if (!student?.attempt?.submittedAt) return conflict("QUIZ_NOT_SUBMITTED");
        const question = questionsOf(store, quiz.id).find(
          (q) => q.id === answer.assignmentOnQuizId,
        );
        if (!question) return notFound(ANSWER_NOT_FOUND);
        if (score > question.points) {
          return badRequest("Score cannot exceed the question points");
        }
        plan.overrides = [
          ...(plan.overrides ?? []).filter((o) => o.questionId !== question.id),
          { questionId: question.id, score },
        ];
        syncStudentWork(store, quiz, now);
        const after = simulateQuiz(store, quiz, now).get(plan.studentOnAssignmentId);
        const total = sumScores((after?.answers ?? []).map((a) => a.score ?? 0));
        const data: Resolved<typeof OverrideQuizScoreService> = {
          studentOnQuizId: params.id,
          score,
          total,
        };
        return ok(data);
      }
    }
    return notFound(ANSWER_NOT_FOUND);
  });

  // services/quiz.ts ResetQuizAttemptService (quiz-monitor.service.ts reset).
  // The simulated student does not take the quiz again.
  route(
    "POST",
    "/v1/quiz/student-on-assignment/:id/reset",
    (_req, params, store) => {
      const row = store.studentOnAssignments.find((r) => r.id === params.id);
      if (!row) return notFound(STUDENT_WORK_NOT_FOUND);
      const access = teacherQuiz(store, row.assignmentId);
      if ("error" in access) return access.error;
      const subject = findSubject(store, row.subjectId);
      if (subject?.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
      const plan = runOf(store, access.quiz.id)?.students.find(
        (p) => p.studentOnAssignmentId === row.id,
      );
      if (plan) {
        plan.resetAt = new Date().toISOString();
        delete plan.overrides;
      }
      delete row.quizAttempt;
      row.status = "PENDDING";
      row.score = null as unknown as number;
      // quiz-monitor.service.ts reset: completedAt null, not left off.
      row.completedAt = null as unknown as string;
      row.updateAt = timestamp();
      const data: Resolved<typeof ResetQuizAttemptService> = row;
      return ok(data);
    },
  );
}
