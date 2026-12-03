import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type {
  ScoreOnStudent,
  ScoreOnSubject,
  StudentOnSubject,
} from "../../interfaces";
import { guideProgress, markGuideSeen, stepTargets } from "../guide";
import { enterDemo } from "../mode";
import { readySubjectOf } from "../seeds/readySubject";
import { seedGivePoints } from "../seeds/give-points";
import { handleDemoRequest } from "../server/router";
import { loadDemoStore, resetDemoStore, saveDemoStore } from "../store";
import type { DemoStore } from "../store";
import { getTopic } from "./index";

const topic = getTopic("give-points");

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
  enterDemo("give-points", "en");
  resetDemoStore("give-points");
});

afterEach(() => {
  delete globals.window;
  delete globals.localStorage;
  delete globals.sessionStorage;
});

function call(
  method: "GET" | "PATCH" | "POST" | "DELETE",
  path: string,
  body: unknown = undefined,
  query: Record<string, string> = {},
) {
  return handleDemoRequest({ method, path, query, body });
}

const route = (store: DemoStore) => ({
  pathname: "/subject/[subjectId]",
  query: { subjectId: store.subjects[0]?.id },
});

const doneIds = (store: DemoStore) =>
  guideProgress(topic, store, route(store)).doneIds;

function ids() {
  const store = loadDemoStore("give-points");
  const ready = readySubjectOf(store);
  return {
    subjectId: ready.subject.id,
    students: ready.studentOnSubjects,
    items: store.scoreOnSubjects.filter((s) => s.subjectId === ready.subject.id),
  };
}

function give(studentOnSubjectId: string, scoreOnSubjectId: string, score = 1) {
  return call("POST", "/v1/score-on-students", {
    studentOnSubjectId,
    scoreOnSubjectId,
    score,
  });
}

function totalOf(studentOnSubjectId: string): number {
  return (
    loadDemoStore("give-points").studentOnSubjects.find(
      (row) => row.id === studentOnSubjectId,
    ) as StudentOnSubject
  ).totalSpeicalScore;
}

const ICON = "https://storage.tatugaschool.com/AVATAR/Good-job.webp";

// ---- topic and seed -------------------------------------------------------

test("give-points: the give steps ring the Give button, else the way back to it", () => {
  const byId = Object.fromEntries(topic.steps.map((step) => [step.id, step]));
  const anywhere = { pathname: "", query: {} };
  // The first name on screen and not covered is ringed (GuideRing).
  assert.deepEqual(stepTargets(byId["give-one"], anywhere), [
    "give-points",
    "student-card",
    "segment-students",
  ]);
  assert.deepEqual(stepTargets(byId["give-several"], anywhere), [
    "give-points",
    "select-several",
    "segment-students",
  ]);
  // On the Groups view there are no cards and no Select several button:
  // every step ends with the way back to the Students view.
  for (const step of topic.steps) {
    assert.equal(stepTargets(step, anywhere).at(-1), "segment-students", step.id);
  }
  // No step names a point item: the sample school has the Thai default
  // items in both languages.
  for (const step of topic.steps) {
    assert.ok(!step.body("en").includes("Good Job"), step.id);
  }
});

test("give-points: registered with its title and steps in both languages", () => {
  assert.equal(topic.id, "give-points");
  assert.equal(topic.title("en"), "Give points in class");
  assert.equal(topic.title("th"), "ให้คะแนนในห้องเรียน");
  assert.ok(topic.steps.length >= 3 && topic.steps.length <= 6);
  for (const lang of ["en", "th"] as const) {
    assert.ok(topic.finishTitle(lang).length > 0);
    assert.ok(topic.finishBody(lang).length > 0);
    for (const step of topic.steps) {
      assert.ok(step.title(lang).length > 0, step.id);
      assert.ok(step.body(lang).length > 0, step.id);
      assert.ok(step.target !== null, step.id);
    }
  }
});

test("give-points: the seed is the prepared subject with nobody scored yet", () => {
  for (const lang of ["en", "th"] as const) {
    const store = seedGivePoints(lang);
    assert.equal(store.topic, "give-points");
    assert.equal(store.language, lang);
    const ready = readySubjectOf(store);
    assert.equal(ready.students.length, 10);
    assert.equal(ready.studentOnSubjects.length, 10);
    assert.ok(
      ready.studentOnSubjects.every((row) => row.totalSpeicalScore === 0),
    );
    assert.deepEqual(store.scoreOnStudents, []);
    const items = store.scoreOnSubjects.filter(
      (s) => s.subjectId === ready.subject.id,
    );
    assert.ok(items.length >= 5);
    assert.ok(items.some((s) => s.score > 0));
    assert.ok(topic.startUrl(store).startsWith(`/subject/${ready.subject.id}`));
    assert.ok(!topic.startUrl(store).includes("menu="));
  }
});

test("give-points: step list", () => {
  assert.deepEqual(
    topic.steps.map((s) => s.id),
    ["open-student", "give-one", "select-several", "give-several"],
  );
});

// ---- handlers: reads ------------------------------------------------------

test("handlers: reads list the subject's items and points", () => {
  const { subjectId, students, items } = ids();
  const list = call("GET", `/v1/score-on-subjects/subject/${subjectId}`);
  assert.equal(list.status, 200);
  assert.equal((list.data as ScoreOnSubject[]).length, items.length);

  assert.deepEqual(
    call("GET", "/v1/score-on-students/subject", undefined, { subjectId }).data,
    [],
  );
  give(students[0].id, items[0].id);
  const all = call("GET", "/v1/score-on-students/subject", undefined, {
    subjectId,
  });
  assert.equal((all.data as ScoreOnStudent[]).length, 1);
  const one = call(
    "GET",
    `/v1/score-on-students/studentOnSubject/${students[0].id}`,
  );
  assert.equal((one.data as ScoreOnStudent[]).length, 1);
  const other = call(
    "GET",
    `/v1/score-on-students/studentOnSubject/${students[1].id}`,
  );
  assert.deepEqual(other.data, []);
});

test("handlers: read errors", () => {
  const unknown = "0".repeat(24);
  assert.equal(
    call("GET", `/v1/score-on-subjects/subject/${unknown}`).status,
    404,
  );
  assert.equal(call("GET", "/v1/score-on-subjects/subject/nope").status, 400);
  assert.equal(
    call("GET", "/v1/score-on-students/subject", undefined, {
      subjectId: unknown,
    }).status,
    404,
  );
  assert.equal(
    call("GET", "/v1/score-on-students/subject", undefined, { subjectId: "x" })
      .status,
    400,
  );
  const missing = call(
    "GET",
    `/v1/score-on-students/studentOnSubject/${unknown}`,
  );
  assert.equal(missing.status, 404);
  assert.equal(
    (missing.data as { message: string }).message,
    "Student not found",
  );
});

// ---- handlers: giving points ----------------------------------------------

test("handlers: giving a point saves it and moves the student's total", () => {
  const { students, items } = ids();
  const good = items.find((i) => i.score > 0) as ScoreOnSubject;
  const response = give(students[2].id, good.id, 3);
  assert.equal(response.status, 201);
  const row = response.data as ScoreOnStudent;
  assert.match(row.id, /^[0-9a-f]{24}$/);
  assert.equal(row.score, 3);
  assert.equal(row.title, good.title);
  assert.equal(row.icon, good.icon);
  assert.equal(row.studentOnSubjectId, students[2].id);
  assert.equal(row.studentId, students[2].studentId);
  assert.equal(row.subjectId, students[2].subjectId);
  assert.equal(row.schoolId, students[2].schoolId);
  assert.equal(totalOf(students[2].id), 3);

  give(students[2].id, good.id, -1);
  assert.equal(totalOf(students[2].id), 2);
  assert.equal(totalOf(students[3].id), 0);
});

test("handlers: a score sent as a string is read as a number, like the server", () => {
  const { students, items } = ids();
  const response = call("POST", "/v1/score-on-students", {
    studentOnSubjectId: students[0].id,
    scoreOnSubjectId: items[0].id,
    score: "2",
  });
  assert.equal(response.status, 201);
  assert.equal(totalOf(students[0].id), 2);
});

test("handlers: custom score gives the difference to the wanted total", () => {
  const { students, items } = ids();
  give(students[0].id, items[0].id, 2);
  const response = call("POST", "/v1/score-on-students/custom", {
    studentOnSubjectId: students[0].id,
    scoreOnSubjectId: items[0].id,
    score: 5,
  });
  assert.equal(response.status, 201);
  assert.equal((response.data as ScoreOnStudent).score, 3);
  assert.equal(totalOf(students[0].id), 5);
  const lower = call("POST", "/v1/score-on-students/custom", {
    studentOnSubjectId: students[0].id,
    scoreOnSubjectId: items[0].id,
    score: 1,
  });
  assert.equal((lower.data as ScoreOnStudent).score, -4);
  assert.equal(totalOf(students[0].id), 1);
});

test("handlers: giving points errors change nothing", () => {
  const { students, items } = ids();
  const unknown = "1".repeat(24);
  const before = JSON.stringify(loadDemoStore("give-points"));

  const empty = call("POST", "/v1/score-on-students", {});
  assert.equal(empty.status, 400);
  assert.equal((empty.data as { message: string[] }).message.length, 3);
  assert.equal(
    call("POST", "/v1/score-on-students", {
      studentOnSubjectId: students[0].id,
      scoreOnSubjectId: items[0].id,
      score: "lots",
    }).status,
    400,
  );
  assert.equal(
    call("POST", "/v1/score-on-students", {
      studentOnSubjectId: "bad",
      scoreOnSubjectId: items[0].id,
      score: 1,
    }).status,
    400,
  );
  const noStudent = give(unknown, items[0].id);
  assert.equal(noStudent.status, 404);
  assert.equal(
    (noStudent.data as { message: string }).message,
    "Student not found",
  );
  const noItem = give(students[0].id, unknown);
  assert.equal(noItem.status, 404);
  assert.equal(
    (noItem.data as { message: string }).message,
    "Score on subject not found",
  );
  assert.equal(call("POST", "/v1/score-on-students/custom", {}).status, 400);

  assert.equal(JSON.stringify(loadDemoStore("give-points")), before);
});

test("handlers: a disabled student, a locked and an archived subject refuse points", () => {
  const { students, items } = ids();
  const store = loadDemoStore("give-points");
  store.studentOnSubjects[0].isActive = false;
  saveDemoStore(store);
  const disabled = give(store.studentOnSubjects[0].id, items[0].id);
  assert.equal(disabled.status, 403);
  assert.equal(
    (disabled.data as { message: string }).message,
    "Student is disabled",
  );

  const next = loadDemoStore("give-points");
  next.subjects[0].isLocked = true;
  saveDemoStore(next);
  const locked = give(students[5].id, items[0].id);
  assert.equal(locked.status, 403);
  assert.equal(
    (locked.data as { message: string }).message,
    "Subject is locked. Cannot make any changes!",
  );

  const last = loadDemoStore("give-points");
  last.subjects[0].isLocked = false;
  last.subjects[0].isAchieved = true;
  saveDemoStore(last);
  const archived = give(students[5].id, items[0].id);
  assert.equal(archived.status, 403);
  assert.equal(loadDemoStore("give-points").scoreOnStudents.length, 0);
});

test("handlers: deleting a point takes it back from the total", () => {
  const { students, items } = ids();
  const row = give(students[0].id, items[0].id, 4).data as ScoreOnStudent;
  assert.equal(totalOf(students[0].id), 4);
  const response = call("DELETE", `/v1/score-on-students/${row.id}`);
  assert.equal(response.status, 200);
  assert.deepEqual(response.data, {
    message: "Delete score on student successfully",
  });
  assert.equal(totalOf(students[0].id), 0);
  assert.equal(loadDemoStore("give-points").scoreOnStudents.length, 0);
  assert.equal(call("DELETE", `/v1/score-on-students/${row.id}`).status, 404);
  assert.equal(call("DELETE", "/v1/score-on-students/nope").status, 400);
});

// ---- handlers: point items ------------------------------------------------

test("handlers: point items can be created, changed and deleted", () => {
  const { subjectId, students, items } = ids();
  const made = call("POST", "/v1/score-on-subjects", {
    score: 2,
    title: "Teamwork",
    icon: ICON,
    blurHash: "UEO{GV?D05-m~9WDIqah0NWV08M~X_ows.ov",
    subjectId,
  });
  assert.equal(made.status, 201);
  const item = made.data as ScoreOnSubject;
  assert.match(item.id, /^[0-9a-f]{24}$/);
  assert.equal(item.isDeleted, false);
  assert.equal(item.schoolId, items[0].schoolId);
  const listed = call("GET", `/v1/score-on-subjects/subject/${subjectId}`)
    .data as ScoreOnSubject[];
  assert.equal(listed.length, items.length + 1);

  const patched = call("PATCH", "/v1/score-on-subjects", {
    query: { socreOnSubjectId: item.id },
    body: { title: "Team spirit", score: 3 },
  });
  assert.equal(patched.status, 200);
  assert.equal((patched.data as ScoreOnSubject).title, "Team spirit");
  assert.equal((patched.data as ScoreOnSubject).score, 3);

  // Soft delete through isDeleted hides it from the list.
  call("PATCH", "/v1/score-on-subjects", {
    query: { socreOnSubjectId: item.id },
    body: { isDeleted: true },
  });
  const hidden = call("GET", `/v1/score-on-subjects/subject/${subjectId}`)
    .data as ScoreOnSubject[];
  assert.equal(hidden.length, items.length);

  // Deleting an item drops the points given from it, but not the totals
  // (the server leaves them too).
  give(students[0].id, items[0].id, 2);
  const removed = call("DELETE", `/v1/score-on-subjects/${items[0].id}`);
  assert.equal(removed.status, 200);
  const after = loadDemoStore("give-points");
  assert.equal(after.scoreOnStudents.length, 0);
  assert.ok(!after.scoreOnSubjects.some((s) => s.id === items[0].id));
  assert.equal(totalOf(students[0].id), 2);
});

test("handlers: point item errors", () => {
  const { subjectId, items } = ids();
  const unknown = "2".repeat(24);
  assert.equal(call("POST", "/v1/score-on-subjects", {}).status, 400);
  assert.equal(
    call("POST", "/v1/score-on-subjects", {
      score: 1,
      title: "x",
      icon: "not a url",
      blurHash: "h",
      subjectId,
    }).status,
    400,
  );
  assert.equal(
    call("POST", "/v1/score-on-subjects", {
      score: 1,
      title: "x",
      icon: ICON,
      blurHash: "h",
      subjectId: unknown,
    }).status,
    404,
  );
  assert.equal(
    call("PATCH", "/v1/score-on-subjects", {
      query: { socreOnSubjectId: items[0].id },
      body: { icon: ICON },
    }).status,
    400,
  );
  assert.equal(
    call("PATCH", "/v1/score-on-subjects", {
      query: { socreOnSubjectId: unknown },
      body: { title: "x" },
    }).status,
    404,
  );
  assert.equal(call("DELETE", `/v1/score-on-subjects/${unknown}`).status, 404);
});

test("handlers: a subject holds at most 100 point items", () => {
  const { subjectId, items } = ids();
  for (let i = items.length; i < 100; i += 1) {
    const response = call("POST", "/v1/score-on-subjects", {
      score: 1,
      title: `Item ${i}`,
      icon: ICON,
      blurHash: "h",
      subjectId,
    });
    assert.equal(response.status, 201);
  }
  const over = call("POST", "/v1/score-on-subjects", {
    score: 1,
    title: "One too many",
    icon: ICON,
    blurHash: "h",
    subjectId,
  });
  assert.equal(over.status, 400);
  assert.match((over.data as { message: string }).message, /Limit reached/);
});

test("handlers: work for a subject the visitor made, not only the seed's", () => {
  const store = loadDemoStore("give-points");
  const made = call("POST", "/v1/subjects", {
    schoolId: store.school.id,
    classId: store.classrooms[0].id,
    title: "Math",
    educationYear: "1/2026",
    description: "",
  });
  assert.equal(made.status, 201);
  const next = loadDemoStore("give-points");
  const subject = next.subjects.find((s) => s.title === "Math");
  assert.ok(subject);
  const rows = next.studentOnSubjects.filter((r) => r.subjectId === subject?.id);
  const items = next.scoreOnSubjects.filter((s) => s.subjectId === subject?.id);
  assert.ok(rows.length > 0 && items.length > 0);
  assert.equal(give(rows[0].id, items[0].id).status, 201);
  assert.equal(totalOf(rows[0].id), 1);
});

// ---- steps ----------------------------------------------------------------

test("steps: nothing is done on a fresh seed and the first step is current", () => {
  const store = seedGivePoints("en");
  const progress = guideProgress(topic, store, route(store));
  assert.equal(progress.doneCount, 0);
  assert.equal(progress.finished, false);
  assert.equal(progress.currentStep?.id, "open-student");
});

test("steps: opening the points window is a seen step and survives a reload", () => {
  const store = loadDemoStore("give-points");
  assert.equal(markGuideSeen(store, "score-panel"), true);
  saveDemoStore(store);
  const reloaded = loadDemoStore("give-points");
  assert.deepEqual(doneIds(reloaded), ["open-student"]);
  assert.equal(
    guideProgress(topic, reloaded, route(reloaded)).currentStep?.id,
    "give-one",
  );
});

test("steps: one point finishes give-one, even before the window was seen", () => {
  const { students, items } = ids();
  give(students[0].id, items[0].id);
  const store = loadDemoStore("give-points");
  assert.deepEqual(doneIds(store), ["give-one"]);
  assert.equal(
    guideProgress(topic, store, route(store)).currentStep?.id,
    "open-student",
  );
});

test("steps: several students finish give-several out of order", () => {
  const { students, items } = ids();
  for (const student of students.slice(0, 3)) give(student.id, items[0].id);
  const store = loadDemoStore("give-points");
  assert.deepEqual(doneIds(store), ["give-one", "give-several"]);
  markGuideSeen(store, "select-bar");
  markGuideSeen(store, "score-panel");
  const progress = guideProgress(topic, store, route(store));
  assert.equal(progress.finished, true);
  assert.equal(progress.doneCount, 4);
});

test("steps: two students are not enough for give-several", () => {
  const { students, items } = ids();
  give(students[0].id, items[0].id);
  give(students[0].id, items[1].id);
  give(students[1].id, items[0].id);
  assert.deepEqual(doneIds(loadDemoStore("give-points")), ["give-one"]);
});

test("steps: deleting points or the point item un-ticks the steps", () => {
  const { students, items } = ids();
  const rows = students
    .slice(0, 3)
    .map((s) => give(s.id, items[0].id).data as ScoreOnStudent);
  const store = loadDemoStore("give-points");
  markGuideSeen(store, "score-panel");
  markGuideSeen(store, "select-bar");
  saveDemoStore(store);
  assert.equal(guideProgress(topic, store, route(store)).finished, true);

  call("DELETE", `/v1/score-on-students/${rows[0].id}`);
  assert.deepEqual(doneIds(loadDemoStore("give-points")), [
    "open-student",
    "give-one",
    "select-several",
  ]);
  call("DELETE", `/v1/score-on-subjects/${items[0].id}`);
  assert.deepEqual(doneIds(loadDemoStore("give-points")), [
    "open-student",
    "select-several",
  ]);
});

test("steps: points of students no longer on the roster do not count", () => {
  const { students, items } = ids();
  for (const student of students.slice(0, 3)) give(student.id, items[0].id);
  const store = loadDemoStore("give-points");
  // As if the roster rows were deleted while the points rows stayed behind.
  store.studentOnSubjects = store.studentOnSubjects.filter(
    (row) => !students.slice(0, 3).some((s) => s.id === row.id),
  );
  assert.deepEqual(doneIds(store), []);
  // No subject at all: still no crash.
  store.subjects = [];
  assert.deepEqual(doneIds(store), []);
});
