import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type {
  Assignment,
  AssignmentOnQuiz,
  QuizMonitorView,
  QuizReviewView,
  StudentOnAssignment,
} from "../../interfaces";
import { guideProgress, markGuideSeen, stepTargets } from "../guide";
import type { DemoRoute } from "../guide";
import { enterDemo } from "../mode";
import { readySubjectOf } from "../seeds/readySubject";
import { sampleQuizQuestions, seedMakeAQuiz } from "../seeds/make-a-quiz";
import { handleDemoRequest } from "../server/router";
import { loadDemoStore, resetDemoStore, saveDemoStore } from "../store";
import type { DemoStore } from "../store";
import { getTopic } from "./index";
import {
  MONITOR_SUBMITTED_ROW,
  SAMPLE_QUESTION_COUNT,
  STUDENT_PANEL_SUBMITTED,
} from "./make-a-quiz";

const topic = getTopic("make-a-quiz");

type Globals = {
  window?: unknown;
  localStorage?: unknown;
  sessionStorage?: unknown;
};
const globals = globalThis as unknown as Globals;

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

function useTopic(id: "make-a-quiz" | "assign-and-grade") {
  const local = memoryStorage();
  const session = memoryStorage();
  globals.window = {
    localStorage: local,
    sessionStorage: session,
    navigator: { language: "en-US" },
  };
  globals.localStorage = local;
  globals.sessionStorage = session;
  enterDemo(id, "en");
  resetDemoStore(id);
}

beforeEach(() => useTopic("make-a-quiz"));

afterEach(() => {
  delete globals.window;
  delete globals.localStorage;
  delete globals.sessionStorage;
});

function call(
  method: "GET" | "PATCH" | "POST" | "DELETE",
  path: string,
  body: unknown = undefined,
) {
  return handleDemoRequest({ method, path, query: {}, body });
}

const store = () => loadDemoStore("make-a-quiz");
const subjectId = () => readySubjectOf(store()).subject.id;

function createQuiz(): Assignment {
  const response = call("POST", "/v1/assignments", {
    title: "Untitled quiz",
    beginDate: new Date().toISOString(),
    type: "Quiz",
    status: "Draft",
    subjectId: subjectId(),
    assignAll: true,
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  return response.data as Assignment;
}

function addSamples(assignmentId: string): AssignmentOnQuiz[] {
  return sampleQuizQuestions("en").map((question) => {
    const response = call("POST", "/v1/quiz/questions", { assignmentId, ...question });
    assert.equal(response.status, 201, JSON.stringify(response.data));
    return response.data as AssignmentOnQuiz;
  });
}

function patchQuiz(assignmentId: string, data: Record<string, unknown>) {
  return call("PATCH", "/v1/assignments", { query: { assignmentId }, data });
}

/**
 * Moves the simulated class `seconds` further on: the run was published, and
 * the quiz assigned, that much earlier.
 */
function elapse(seconds: number) {
  const s = store();
  const earlier = (time: string) =>
    new Date(Date.parse(time) - seconds * 1000).toISOString();
  for (const run of s.quizRuns) {
    run.publishedAt = earlier(run.publishedAt);
    const quiz = s.assignments.find((a) => a.id === run.assignmentId);
    if (quiz) quiz.beginDate = earlier(quiz.beginDate);
  }
  saveDemoStore(s);
}

const monitor = (id: string) =>
  call("GET", `/v1/quiz/assignment/${id}/monitor`).data as QuizMonitorView;

const quizRoute = (s: DemoStore, quiz: Assignment, tab?: string): DemoRoute => ({
  pathname: "/subject/[subjectId]/quiz/[assignmentId]",
  query: { subjectId: s.subjects[0].id, assignmentId: quiz.id, ...(tab ? { tab } : {}) },
});
const classworkRoute = (s: DemoStore): DemoRoute => ({
  pathname: "/subject/[subjectId]",
  query: { subjectId: s.subjects[0].id, menu: "Classwork" },
});

const doneIds = (s: DemoStore, route: DemoRoute) => guideProgress(topic, s, route).doneIds;

/** Publishes a quiz with the sample questions and a time limit. */
function publishedQuiz(settings: Record<string, unknown> = { timeLimitMinutes: 10 }) {
  const quiz = createQuiz();
  addSamples(quiz.id);
  assert.equal(patchQuiz(quiz.id, { quizSettings: settings }).status, 200);
  assert.equal(patchQuiz(quiz.id, { status: "Published" }).status, 200);
  return quiz;
}

// ---- topic, strings, seed ---------------------------------------------------

test("make-a-quiz: registered with its title and steps in both languages", () => {
  assert.equal(topic.id, "make-a-quiz");
  assert.equal(topic.title("en"), "Make a quiz");
  assert.equal(topic.title("th"), "สร้างแบบทดสอบ");
  assert.deepEqual(
    topic.steps.map((step) => step.id),
    ["create-quiz", "add-question", "time-limit", "publish", "watch-monitor", "open-student"],
  );
  for (const lang of ["en", "th"] as const) {
    assert.ok(topic.finishTitle(lang).length > 0);
    assert.ok(topic.finishBody(lang).length > 0);
    assert.ok(topic.panelAction?.label(lang).length);
    for (const step of topic.steps) {
      assert.ok(step.title(lang).length > 0, step.id);
      assert.ok(step.body(lang).length > 0, step.id);
    }
  }
});

test("make-a-quiz: the seed is the prepared subject with no classwork, opening on Classwork", () => {
  for (const lang of ["en", "th"] as const) {
    const seeded = seedMakeAQuiz(lang);
    assert.equal(seeded.topic, "make-a-quiz");
    assert.equal(readySubjectOf(seeded).studentOnSubjects.length, 10);
    assert.deepEqual(seeded.assignments, []);
    assert.deepEqual(seeded.quizQuestions, []);
    assert.deepEqual(seeded.quizRuns, []);
    assert.equal(
      topic.startUrl(seeded),
      `/subject/${seeded.subjects[0].id}?menu=Classwork`,
    );
  }
});

test("make-a-quiz: nothing is done on a fresh seed", () => {
  const s = store();
  assert.deepEqual(doneIds(s, classworkRoute(s)), []);
});

test("make-a-quiz: the sample questions are valid in both languages", () => {
  for (const lang of ["en", "th"] as const) {
    assert.equal(sampleQuizQuestions(lang).length, SAMPLE_QUESTION_COUNT);
  }
  const quiz = createQuiz();
  assert.equal(addSamples(quiz.id).length, 3);
});

// ---- steps --------------------------------------------------------------------

test("make-a-quiz: each step completes from the store and the page", () => {
  const quiz = createQuiz();
  let s = store();
  assert.deepEqual(doneIds(s, quizRoute(s, quiz)), ["create-quiz"]);
  // Leaving an empty quiz keeps step 1 done; step 2 leads back to its card.
  assert.deepEqual(doneIds(s, classworkRoute(s)), ["create-quiz"]);
  const stepTwo = topic.steps.find((step) => step.id === "add-question")!;
  assert.deepEqual(stepTargets(stepTwo, classworkRoute(s)), ["classwork-card"]);
  assert.deepEqual(
    stepTargets(stepTwo, { pathname: "/subject/[subjectId]", query: {} }),
    ["menu-classwork"],
  );

  const added = call("POST", "/v1/quiz/questions", {
    assignmentId: quiz.id,
    type: "SINGLE",
    prompt: "New question",
    points: 1,
    options: [
      { id: "a1", text: "Option 1", imageUrl: null, isCorrect: true },
      { id: "b2", text: "Option 2", imageUrl: null, isCorrect: false },
    ],
    blanks: [],
  });
  assert.equal(added.status, 201);
  s = store();
  assert.deepEqual(doneIds(s, classworkRoute(s)), ["create-quiz", "add-question"]);

  assert.equal(patchQuiz(quiz.id, { quizSettings: { timeLimitMinutes: 10 } }).status, 200);
  s = store();
  assert.ok(doneIds(s, classworkRoute(s)).includes("time-limit"));

  assert.equal(patchQuiz(quiz.id, { status: "Published" }).status, 200);
  s = store();
  assert.deepEqual(doneIds(s, quizRoute(s, quiz)), [
    "create-quiz",
    "add-question",
    "time-limit",
    "publish",
  ]);

  markGuideSeen(s, MONITOR_SUBMITTED_ROW);
  markGuideSeen(s, STUDENT_PANEL_SUBMITTED);
  const progress = guideProgress(topic, s, quizRoute(s, quiz, "monitor"));
  assert.equal(progress.finished, true);
});

test("make-a-quiz: rings follow the page and the editor's tab", () => {
  const byId = Object.fromEntries(topic.steps.map((step) => [step.id, step]));
  const s = store();
  assert.deepEqual(
    stepTargets(byId["create-quiz"], { pathname: "/subject/[subjectId]", query: {} }),
    ["menu-classwork"],
  );
  assert.deepEqual(stepTargets(byId["create-quiz"], classworkRoute(s)), [
    "classwork-type-quiz",
    "classwork-type",
    "create-classwork",
  ]);
  const quiz = createQuiz();
  const fresh = store();
  assert.deepEqual(stepTargets(byId["add-question"], quizRoute(fresh, quiz)), [
    "quiz-question-type",
    "quiz-add-question",
  ]);
  assert.deepEqual(stepTargets(byId["time-limit"], quizRoute(fresh, quiz)), [
    "quiz-tab-settings",
  ]);
  // The header's save first: it has that name only while a typed limit is unsaved.
  assert.deepEqual(stepTargets(byId["time-limit"], quizRoute(fresh, quiz, "settings")), [
    "quiz-save-settings",
    "quiz-time-limit",
  ]);
  assert.deepEqual(stepTargets(byId["publish"], quizRoute(fresh, quiz, "settings")), [
    "quiz-publish",
  ]);
  assert.deepEqual(stepTargets(byId["watch-monitor"], quizRoute(fresh, quiz)), [
    "quiz-tab-monitor",
  ]);
  assert.deepEqual(stepTargets(byId["open-student"], quizRoute(fresh, quiz, "monitor")), [
    MONITOR_SUBMITTED_ROW,
  ]);
  assert.deepEqual(stepTargets(byId["open-student"], classworkRoute(fresh)), [
    "classwork-card",
  ]);
});

test("make-a-quiz: the panel adds 3 sample questions to the quiz on screen until it is locked", () => {
  const action = topic.panelAction!;
  assert.equal(action.stepId, "add-question");
  const quiz = createQuiz();
  let s = store();
  assert.equal(action.available(s, classworkRoute(s)), false);
  assert.equal(action.available(s, quizRoute(s, quiz)), true);
  action.run(s, quizRoute(s, quiz), handleDemoRequest);
  s = store();
  assert.equal(s.quizQuestions.filter((q) => q.assignmentId === quiz.id).length, 3);
  assert.equal(s.assignments.find((a) => a.id === quiz.id)?.maxScore, 5);
  assert.ok(doneIds(s, quizRoute(s, quiz)).includes("add-question"));

  assert.equal(patchQuiz(quiz.id, { status: "Published" }).status, 200);
  elapse(10);
  s = store();
  assert.equal(action.available(s, quizRoute(s, quiz)), false, "locked once a student started");
});

// ---- handlers: creating ---------------------------------------------------------

test("make-a-quiz handlers: POST /v1/assignments makes a quiz as the server does", () => {
  const quiz = createQuiz();
  assert.equal(quiz.type, "Quiz");
  assert.equal(quiz.maxScore, 0);
  assert.deepEqual(quiz.quizSettings, {
    scoringMode: "ALL_OR_NOTHING",
    timeLimitMinutes: null,
    shuffleQuestions: false,
    shuffleOptions: false,
    testMode: false,
    showAnswersAfterSubmit: false,
    passPercent: null,
  });
  const rows = store().studentOnAssignments.filter((r) => r.assignmentId === quiz.id);
  assert.equal(rows.length, 10);
  assert.ok(rows.every((r) => r.isAssigned && r.status === "PENDDING"));
  // Read back as the editor reads it.
  const read = call("GET", `/v1/assignments/${quiz.id}`);
  assert.equal((read.data as Assignment).type, "Quiz");
  assert.deepEqual(call("GET", `/v1/quiz/assignment/${quiz.id}/questions`).data, []);
  const generation = call("GET", `/v1/quiz/assignment/${quiz.id}/generation`);
  assert.deepEqual(generation.data, { job: null, usage: { used: 0, limit: 5, plan: "FREE" } });
});

test("make-a-quiz handlers: other types still go to assign-and-grade; bad input is refused", () => {
  const made = call("POST", "/v1/assignments", {
    title: "Homework",
    beginDate: new Date().toISOString(),
    type: "Assignment",
    status: "Published",
    subjectId: subjectId(),
    maxScore: 10,
  });
  assert.equal(made.status, 201);
  assert.equal((made.data as Assignment).type, "Assignment");
  const noTitle = call("POST", "/v1/assignments", {
    title: "",
    beginDate: new Date().toISOString(),
    type: "Quiz",
    status: "Draft",
    subjectId: subjectId(),
  });
  assert.equal(noTitle.status, 400);
  const badSettings = call("POST", "/v1/assignments", {
    title: "Q",
    beginDate: new Date().toISOString(),
    type: "Quiz",
    status: "Draft",
    subjectId: subjectId(),
    quizSettings: { timeLimitMinutes: 0 },
  });
  assert.equal(badSettings.status, 400);
  assert.equal(store().assignments.length, 1);
});

test("assign-and-grade still refuses to create a quiz", () => {
  useTopic("assign-and-grade");
  const s = loadDemoStore("assign-and-grade");
  const before = s.assignments.length;
  const response = call("POST", "/v1/assignments", {
    title: "Quiz",
    beginDate: new Date().toISOString(),
    type: "Quiz",
    status: "Draft",
    subjectId: s.subjects[0].id,
    assignAll: true,
  });
  assert.equal(response.status, 501);
  assert.equal(loadDemoStore("assign-and-grade").assignments.length, before);
});

test("make-a-quiz handlers: quiz settings merge; maxScore stays the points total", () => {
  const quiz = createQuiz();
  addSamples(quiz.id);
  const patched = patchQuiz(quiz.id, {
    maxScore: 99,
    quizSettings: { timeLimitMinutes: 10, testMode: true },
  });
  assert.equal(patched.status, 200);
  let saved = store().assignments.find((a) => a.id === quiz.id)!;
  assert.equal(saved.maxScore, 5);
  assert.equal(saved.quizSettings?.timeLimitMinutes, 10);
  assert.equal(saved.quizSettings?.testMode, true);
  assert.equal(patchQuiz(quiz.id, { quizSettings: { scoringMode: "PARTIAL" } }).status, 200);
  saved = store().assignments.find((a) => a.id === quiz.id)!;
  assert.equal(saved.quizSettings?.timeLimitMinutes, 10, "kept");
  assert.equal(saved.quizSettings?.scoringMode, "PARTIAL");
  assert.equal(patchQuiz(quiz.id, { quizSettings: { timeLimitMinutes: 601 } }).status, 400);
  assert.equal(patchQuiz(quiz.id, { quizSettings: { scoringMode: "SOME" } }).status, 400);
  assert.equal(patchQuiz(quiz.id, { quizSettings: { timeLimitMinutes: null } }).status, 200);
  assert.equal(
    store().assignments.find((a) => a.id === quiz.id)!.quizSettings?.timeLimitMinutes,
    null,
  );
});

// ---- handlers: questions -----------------------------------------------------------

test("make-a-quiz handlers: question create, update, reorder, delete with the server's checks", () => {
  const quiz = createQuiz();
  const [q1, q2, q3] = addSamples(quiz.id);
  assert.deepEqual([q1.order, q2.order, q3.order], [0, 1, 2]);

  const noBlank = call("POST", "/v1/quiz/questions", {
    assignmentId: quiz.id,
    type: "FILL_BLANK",
    prompt: "No token here",
    points: 1,
    options: [],
    blanks: [{ id: "x", acceptedAnswers: ["a"] }],
  });
  assert.equal(noBlank.status, 400);
  assert.equal((noBlank.data as { message: string }).message, "Blank x is missing from the prompt");
  const twoCorrect = call("PATCH", `/v1/quiz/questions/${q1.id}`, {
    options: q1.options.map((o) => ({ ...o, isCorrect: true })),
  });
  assert.equal(twoCorrect.status, 400);
  assert.equal(
    (twoCorrect.data as { message: string }).message,
    "Single-answer questions need exactly one correct option",
  );
  const attachment = call("PATCH", `/v1/quiz/questions/${q1.id}`, {
    attachment: { url: "https://x.test/a.png", name: "a", kind: "IMAGE", mimeType: "image/png", size: 1 },
  });
  assert.equal(attachment.status, 501);
  const notQuiz = call("GET", `/v1/quiz/assignment/${"0".repeat(24)}/questions`);
  assert.equal(notQuiz.status, 404);

  const points = call("PATCH", `/v1/quiz/questions/${q1.id}`, { points: 4, prompt: "  Changed" });
  assert.equal(points.status, 200);
  assert.equal(store().assignments.find((a) => a.id === quiz.id)?.maxScore, 8);

  const wrongIds = call("PATCH", `/v1/quiz/assignment/${quiz.id}/reorder`, { ids: [q1.id, q2.id] });
  assert.equal(wrongIds.status, 400);
  const reorder = call("PATCH", `/v1/quiz/assignment/${quiz.id}/reorder`, {
    ids: [q3.id, q1.id, q2.id],
  });
  assert.equal(reorder.status, 200);
  assert.deepEqual(
    (reorder.data as AssignmentOnQuiz[]).map((q) => q.id),
    [q3.id, q1.id, q2.id],
  );

  assert.equal(call("DELETE", `/v1/quiz/questions/${q2.id}`).status, 200);
  assert.equal(call("DELETE", `/v1/quiz/questions/${q2.id}`).status, 404);
  assert.equal(store().assignments.find((a) => a.id === quiz.id)?.maxScore, 6);
});

test("make-a-quiz handlers: questions lock once a simulated student has started", () => {
  const quiz = publishedQuiz();
  const [question] = store().quizQuestions;
  // Published but nobody has started yet: still editable.
  assert.equal(call("PATCH", `/v1/quiz/questions/${question.id}`, { points: 2 }).status, 200);
  assert.equal(monitor(quiz.id).locked, false);
  elapse(10);
  assert.equal(monitor(quiz.id).locked, true);
  const locked = call("PATCH", `/v1/quiz/questions/${question.id}`, { points: 3 });
  assert.equal(locked.status, 409);
  assert.equal((locked.data as { message: string }).message, "QUIZ_LOCKED");
  assert.equal(call("DELETE", `/v1/quiz/questions/${question.id}`).status, 409);
});

// ---- handlers: the monitor ------------------------------------------------------------

test("make-a-quiz handlers: the monitor changes over time and ends with every status", () => {
  const quiz = publishedQuiz();
  const first = monitor(quiz.id);
  assert.equal(first.rows.length, 10);
  assert.equal(first.questionCount, 3);
  assert.equal(first.testMode, false);
  assert.ok(first.rows.every((row) => row.status === "NOT_STARTED"));

  elapse(12);
  const early = monitor(quiz.id);
  assert.ok(early.rows.some((row) => row.status === "ANSWERING"));
  assert.ok(early.rows.every((row) => row.riskScore === null && row.integritySummary === null));

  elapse(78);
  const late = monitor(quiz.id);
  const count = (status: string) => late.rows.filter((row) => row.status === status).length;
  assert.equal(count("SUBMITTED"), 8);
  assert.equal(count("ANSWERING"), 1);
  assert.equal(count("NOT_STARTED"), 1);
  const submitted = late.rows.find((row) => row.status === "SUBMITTED")!;
  assert.equal(submitted.answeredCount, 3);
  assert.equal(typeof submitted.score, "number");

  // Their work is written back, as the server's finalize does.
  const row = store().studentOnAssignments.find(
    (r) => r.id === submitted.studentOnAssignmentId,
  ) as StudentOnAssignment;
  assert.equal(row.status, "REVIEWD");
  assert.equal(row.score, submitted.score);
  assert.ok(row.quizAttempt?.submittedAt);
});

test("make-a-quiz handlers: a quiz assigned for later has no one starting before then", () => {
  const quiz = createQuiz();
  addSamples(quiz.id);
  const inFiveMinutes = new Date(Date.now() + 300_000).toISOString();
  assert.equal(
    patchQuiz(quiz.id, { beginDate: inFiveMinutes, quizSettings: { timeLimitMinutes: 10 } }).status,
    200,
  );
  assert.equal(patchQuiz(quiz.id, { status: "Published" }).status, 200);
  // 90 s after publishing, still 210 s before it opens.
  elapse(90);
  let view = monitor(quiz.id);
  assert.ok(view.rows.every((row) => row.status === "NOT_STARTED"));
  assert.equal(view.locked, false);
  // 90 s after it opens.
  elapse(300);
  view = monitor(quiz.id);
  assert.equal(view.rows.filter((row) => row.status === "SUBMITTED").length, 8);
  assert.equal(view.locked, true);
});

test("make-a-quiz handlers: test mode at publishing shows an away student with a risk", () => {
  const quiz = publishedQuiz({ timeLimitMinutes: 10, testMode: true });
  elapse(90);
  const view = monitor(quiz.id);
  assert.equal(view.testMode, true);
  const away = view.rows.filter((row) => row.status === "AWAY");
  assert.equal(away.length, 1);
  assert.ok((away[0].riskScore ?? 0) >= 60);
  assert.ok(away[0].integritySummary && away[0].integritySummary.exitCount >= 1);
  const review = call(
    "GET",
    `/v1/quiz/student-on-assignment/${away[0].studentOnAssignmentId}/review`,
  ).data as QuizReviewView;
  assert.ok(review.events.length > 0);
  assert.equal(review.testMode, true);
});

test("make-a-quiz handlers: review, score override and reset", () => {
  const quiz = publishedQuiz({ timeLimitMinutes: 10, scoringMode: "PARTIAL" });
  elapse(90);
  const view = monitor(quiz.id);
  const submitted = view.rows.find((row) => row.status === "SUBMITTED")!;
  const answering = view.rows.find((row) => row.status === "ANSWERING")!;
  const reviewPath = (id: string) => `/v1/quiz/student-on-assignment/${id}/review`;

  const review = call("GET", reviewPath(submitted.studentOnAssignmentId)).data as QuizReviewView;
  assert.equal(review.items.length, 3);
  assert.equal(review.maxScore, 5);
  assert.equal(review.scoringMode, "PARTIAL");
  assert.ok(review.studentOnAssignment.quizAttempt?.submittedAt);
  assert.ok(review.items.every((item) => item.answer && item.answer.score !== null));

  // Override one answer: the total follows.
  const answer = review.items[0].answer!;
  const tooHigh = call("PATCH", `/v1/quiz/student-on-quiz/${answer.id}/score`, { score: 9 });
  assert.equal(tooHigh.status, 400);
  const overridden = call("PATCH", `/v1/quiz/student-on-quiz/${answer.id}/score`, { score: 0.5 });
  assert.equal(overridden.status, 200);
  const result = overridden.data as { studentOnQuizId: string; score: number; total: number };
  assert.equal(result.score, 0.5);
  const after = call("GET", reviewPath(submitted.studentOnAssignmentId)).data as QuizReviewView;
  assert.equal(after.items[0].answer?.teacherOverridden, true);
  assert.equal(after.studentOnAssignment.score, result.total);

  // Still answering: answers have no score and cannot be overridden.
  const open = call("GET", reviewPath(answering.studentOnAssignmentId)).data as QuizReviewView;
  const openAnswer = open.items.find((item) => item.answer)?.answer;
  assert.ok(openAnswer && openAnswer.score === null);
  const notSubmitted = call("PATCH", `/v1/quiz/student-on-quiz/${openAnswer.id}/score`, { score: 0 });
  assert.equal(notSubmitted.status, 409);
  assert.equal(
    call("PATCH", `/v1/quiz/student-on-quiz/${"0".repeat(24)}/score`, { score: 0 }).status,
    404,
  );

  // Reset: the attempt is gone and stays gone.
  const reset = call("POST", `/v1/quiz/student-on-assignment/${submitted.studentOnAssignmentId}/reset`);
  assert.equal(reset.status, 200);
  assert.equal((reset.data as StudentOnAssignment).status, "PENDDING");
  assert.equal((reset.data as StudentOnAssignment).completedAt, null);
  assert.equal((reset.data as StudentOnAssignment).score, null);
  elapse(30);
  const again = monitor(quiz.id).rows.find(
    (row) => row.studentOnAssignmentId === submitted.studentOnAssignmentId,
  )!;
  assert.equal(again.status, "NOT_STARTED");
  assert.equal(again.score, null);
});

test("make-a-quiz handlers: publishing twice keeps the first class; nothing is sent elsewhere", () => {
  const quiz = publishedQuiz();
  const firstRun = store().quizRuns[0];
  assert.equal(patchQuiz(quiz.id, { status: "Draft" }).status, 200);
  assert.equal(patchQuiz(quiz.id, { status: "Published" }).status, 200);
  assert.equal(store().quizRuns.length, 1);
  assert.equal(store().quizRuns[0].publishedAt, firstRun.publishedAt);
  // Duplicate and AI generation are not in the demo.
  assert.equal(call("POST", `/v1/quiz/assignment/${quiz.id}/duplicate`, {}).status, 501);
  assert.equal(call("POST", `/v1/quiz/assignment/${quiz.id}/generation`, {}).status, 501);
});

test("make-a-quiz handlers: a store saved before quizzes existed still loads", () => {
  const s = store() as Partial<DemoStore>;
  delete s.quizQuestions;
  delete s.quizRuns;
  globals.window &&
    (globals.localStorage as ReturnType<typeof memoryStorage>).setItem(
      "demo:make-a-quiz",
      JSON.stringify(s),
    );
  const loaded = store();
  assert.deepEqual(loaded.quizQuestions, []);
  assert.deepEqual(loaded.quizRuns, []);
  assert.equal(loaded.subjects[0].id, s.subjects?.[0].id);
});
