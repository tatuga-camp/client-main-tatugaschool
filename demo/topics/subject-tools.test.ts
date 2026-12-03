import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  guideProgress,
  hasSeenGuide,
  markGuideSeen,
  stepTargets,
} from "../guide";
import type { DemoRoute } from "../guide";
import { enterDemo } from "../mode";
import { readySubjectOf } from "../seeds/readySubject";
import { seedSubjectTools } from "../seeds/subject-tools";
import { DEMO_UNAVAILABLE_MESSAGE, handleDemoRequest } from "../server/router";
import {
  DemoStore,
  loadDemoStore,
  resetDemoStore,
  saveDemoStore,
} from "../store";
import { getTopic } from "./index";

const topic = getTopic("subject-tools");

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

beforeEach(() => {
  const local = memoryStorage();
  const session = memoryStorage();
  globals.window = {
    localStorage: local,
    sessionStorage: session,
    navigator: { language: "en-US" },
  };
  globals.localStorage = local;
  globals.sessionStorage = session;
  enterDemo("subject-tools", "en");
  resetDemoStore("subject-tools");
});

afterEach(() => {
  delete globals.window;
  delete globals.localStorage;
  delete globals.sessionStorage;
});

const routeOf = (store: DemoStore): DemoRoute => ({
  pathname: "/subject/[subjectId]",
  query: { subjectId: store.subjects[0]?.id },
});

const STEP_IDS = [
  "open-pickers",
  "open-wheel",
  "pick-student",
  "open-tools",
  "open-bingo",
  "open-stopwatch",
];

test("subject-tools: registered with its title and steps in both languages", () => {
  assert.equal(topic.id, "subject-tools");
  assert.equal(topic.title("en"), "Subject tools");
  assert.equal(topic.title("th"), "เครื่องมือในรายวิชา");
  assert.deepEqual(
    topic.steps.map((s) => s.id),
    STEP_IDS,
  );
  assert.ok(topic.steps.length >= 3 && topic.steps.length <= 6);
  for (const lang of ["en", "th"] as const) {
    assert.ok(topic.finishTitle(lang).length > 0);
    assert.ok(topic.finishBody(lang).length > 0);
    for (const step of topic.steps) {
      assert.ok(step.title(lang).length > 0, step.id);
      assert.ok(step.body(lang).length > 0, step.id);
      assert.notEqual(step.title("en"), step.title("th"), step.id);
      assert.notEqual(step.body("en"), step.body("th"), step.id);
    }
  }
});

test("subject-tools: every step is a seen step with a target and a distinct seen name", () => {
  const names = new Set<string>();
  for (const step of topic.steps) {
    assert.equal(step.kind, "seen", step.id);
    if (step.kind === "seen") {
      assert.match(step.seen, /^(tool|footer)-[a-z-]+$/);
      names.add(step.seen);
    }
    assert.ok(stepTargets(step, { pathname: "", query: {} }).length > 0, step.id);
  }
  assert.equal(names.size, topic.steps.length);
});

test("subject-tools: the stopwatch step rings the item while the Tools menu is open, else its button", () => {
  const step = topic.steps.find((candidate) => candidate.id === "open-stopwatch")!;
  assert.deepEqual(stepTargets(step, { pathname: "", query: {} }), [
    "footer-stop-watch",
    "footer-group-tools",
  ]);
});

test("subject-tools: the wheel and Bingo steps ring the way back when their menu or tool is closed", () => {
  const byId = Object.fromEntries(topic.steps.map((step) => [step.id, step]));
  const anywhere = { pathname: "", query: {} };
  // The first name on screen and not covered is ringed (GuideRing).
  // The Pickers steps end on "footer-group-tools": the close button of
  // another tool opened first, which covers the footer (Bingo, a picker).
  assert.deepEqual(stepTargets(byId["open-pickers"], anywhere), [
    "footer-group-pickers",
    "footer-group-tools",
  ]);
  assert.deepEqual(stepTargets(byId["open-wheel"], anywhere), [
    "footer-wheel-of-name",
    "footer-group-pickers",
    "footer-group-tools",
  ]);
  assert.deepEqual(stepTargets(byId["pick-student"], anywhere), [
    "wheel-spin",
    "footer-wheel-of-name",
    "footer-group-pickers",
    "footer-group-tools",
  ]);
  assert.deepEqual(stepTargets(byId["open-bingo"], anywhere), [
    "footer-bingo",
    "footer-group-tools",
  ]);
  // Every step ends on a footer menu button, which is always on the page.
  for (const step of topic.steps) {
    const last = stepTargets(step, anywhere).at(-1);
    assert.ok(last?.startsWith("footer-group-"), step.id);
  }
});

test("subject-tools: the seed is the prepared subject and the topic opens on it", () => {
  for (const lang of ["en", "th"] as const) {
    const store = seedSubjectTools(lang);
    assert.equal(store.topic, "subject-tools");
    assert.equal(store.language, lang);
    const ready = readySubjectOf(store);
    assert.equal(ready.students.length, 10);
    assert.equal(ready.studentOnSubjects.length, 10);
    // The wheel and Bingo draw from the active students.
    assert.ok(ready.studentOnSubjects.every((s) => s.isActive));
    assert.deepEqual(store.seenGuides, []);
    assert.equal(ready.subject.title, lang === "th" ? "วิทยาศาสตร์" : "Science");
    assert.ok(topic.startUrl(store).startsWith(`/subject/${ready.subject.id}`));
  }
});

test("subject-tools: nothing is done on a fresh seed", () => {
  const store = seedSubjectTools("en");
  const progress = guideProgress(topic, store, routeOf(store));
  assert.equal(progress.doneCount, 0);
  assert.equal(progress.finished, false);
  assert.equal(progress.currentStep?.id, "open-pickers");
});

test("subject-tools: each seen name completes its step, in order", () => {
  const store = seedSubjectTools("en");
  const route = routeOf(store);
  const expectCurrent = [
    "open-wheel",
    "pick-student",
    "open-tools",
    "open-bingo",
    "open-stopwatch",
    undefined,
  ];
  topic.steps.forEach((step, index) => {
    assert.equal(step.kind, "seen");
    if (step.kind !== "seen") return;
    assert.equal(markGuideSeen(store, step.seen), true);
    const progress = guideProgress(topic, store, route);
    assert.equal(progress.doneCount, index + 1);
    assert.equal(progress.currentStep?.id, expectCurrent[index]);
  });
  assert.equal(guideProgress(topic, store, route).finished, true);
});

test("subject-tools: out of order counts, and the current step is the first open one", () => {
  const store = seedSubjectTools("en");
  markGuideSeen(store, "tool-stopwatch");
  markGuideSeen(store, "tool-bingo");
  const progress = guideProgress(topic, store, routeOf(store));
  assert.deepEqual(progress.doneIds, ["open-bingo", "open-stopwatch"]);
  assert.equal(progress.currentStep?.id, "open-pickers");
  assert.equal(progress.finished, false);
});

test("subject-tools: progress holds on any page, is kept by the store and cleared by Start over", () => {
  let store = loadDemoStore("subject-tools");
  markGuideSeen(store, "tool-wheel");
  saveDemoStore(store);
  store = loadDemoStore("subject-tools");
  assert.equal(hasSeenGuide(store, "tool-wheel"), true);
  const elsewhere: DemoRoute = { pathname: "/school/[schoolId]", query: {} };
  assert.deepEqual(guideProgress(topic, store, elsewhere).doneIds, [
    "open-wheel",
  ]);
  store = resetDemoStore("subject-tools");
  assert.deepEqual(store.seenGuides, []);
  assert.equal(guideProgress(topic, store, routeOf(store)).doneCount, 0);
});

test("subject-tools: seen steps survive deleting the classroom and subject", () => {
  const store = seedSubjectTools("en");
  for (const step of topic.steps) {
    if (step.kind === "seen") markGuideSeen(store, step.seen);
  }
  store.classrooms = [];
  store.students = [];
  store.subjects = [];
  store.studentOnSubjects = [];
  const progress = guideProgress(topic, store, {
    pathname: "/school/[schoolId]",
    query: {},
  });
  assert.equal(progress.finished, true);
});

test("subject-tools: a store saved without seenGuides still works", () => {
  const store = seedSubjectTools("en");
  delete (store as Partial<DemoStore>).seenGuides;
  const progress = guideProgress(topic, store, routeOf(store));
  assert.equal(progress.doneCount, 0);
});

// ---- the reads the tools make ----

function call(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body: unknown = undefined,
) {
  return handleDemoRequest({ method, path, query: {}, body });
}

test("subject-tools handlers: the roster the wheel and Bingo draw from", () => {
  const store = loadDemoStore("subject-tools");
  const ready = readySubjectOf(store);
  const res = call("GET", `/v1/student-on-subjects/subject/${ready.subject.id}`);
  assert.equal(res.status, 200);
  const list = res.data as { isActive: boolean; number: string }[];
  assert.equal(list.length, 10);
  assert.ok(list.every((s) => s.isActive));
  assert.deepEqual(
    list.map((s) => s.number),
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
  );
});

test("subject-tools handlers: the roster follows a student added or removed", () => {
  const store = loadDemoStore("subject-tools");
  const ready = readySubjectOf(store);
  const created = call("POST", "/v1/students", {
    title: "Mr.",
    firstName: "New",
    lastName: "Kid",
    number: "11",
    classId: ready.classroom.id,
  });
  assert.ok(created.status === 200 || created.status === 201);
  let res = call("GET", `/v1/student-on-subjects/subject/${ready.subject.id}`);
  assert.equal((res.data as unknown[]).length, 11);
  const gone = call("DELETE", `/v1/students/${ready.students[0].id}`);
  assert.equal(gone.status, 200);
  res = call("GET", `/v1/student-on-subjects/subject/${ready.subject.id}`);
  assert.equal((res.data as unknown[]).length, 10);
});

test("subject-tools handlers: an unknown subject has no roster to draw from", () => {
  const res = call(
    "GET",
    "/v1/student-on-subjects/subject/000000000000000000000000",
  );
  assert.ok(
    res.status === 404 ||
      (res.status === 200 && (res.data as unknown[]).length === 0),
  );
});

test("subject-tools handlers: the other reads of the subject page answer", () => {
  const store = loadDemoStore("subject-tools");
  const id = readySubjectOf(store).subject.id;
  for (const path of [
    `/v1/subjects/${id}`,
    `/v1/teacher-on-subjects/subject/${id}`,
    `/v1/word-clouds/subject/${id}`,
  ]) {
    assert.equal(call("GET", path).status, 200, path);
  }
});

test("subject-tools handlers: the tools write nothing; a write with no route is unavailable and changes nothing", () => {
  const store = loadDemoStore("subject-tools");
  const id = readySubjectOf(store).subject.id;
  const before = JSON.stringify(loadDemoStore("subject-tools"));
  const res = call("POST", `/v1/subject-tools/${id}`, {});
  assert.equal(res.status, 501);
  assert.equal(
    (res.data as { message: string }).message,
    DEMO_UNAVAILABLE_MESSAGE,
  );
  assert.equal(JSON.stringify(loadDemoStore("subject-tools")), before);
});
