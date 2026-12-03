import { beforeEach, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { newDemoId } from "./ids";
import { DEMO_TOPIC_IDS, enterDemo } from "./mode";
import {
  DEMO_STORE_VERSION,
  DemoStore,
  isDemoStorePersistent,
  loadDemoStore,
  peekDemoStore,
  resetDemoStore,
  retireDemoIds,
  saveDemoStore,
  subscribeDemoStore,
} from "./store";
import { sampleStudents, seedFirstSubject } from "./seeds/firstSubject";
import {
  defaultEducationYear,
  readySubjectOf,
  readySubjectUrl,
  seedReadySubject,
} from "./seeds/readySubject";
import { installDemoStorageShim } from "./storageShim";

const HEX_ID = /^[0-9a-f]{24}$/;
const STORE_KEY = "demo:first-subject";

type Globals = {
  window?: unknown;
  localStorage?: unknown;
  sessionStorage?: unknown;
};
const globals = globalThis as unknown as Globals;

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

type FakeStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

function installWindow(
  localStorage: FakeStorage,
  sessionStorage: FakeStorage = memoryStorage(),
) {
  globals.window = {
    localStorage,
    sessionStorage,
    navigator: { language: "en-US" },
  };
  globals.localStorage = localStorage;
  globals.sessionStorage = sessionStorage;
}

let local = memoryStorage();

beforeEach(() => {
  local = memoryStorage();
  installWindow(local);
  // A successful save puts the module back into its persistent state, so a
  // test that broke storage does not leak into the next one.
  resetDemoStore("first-subject");
  local.map.clear();
});

afterEach(() => {
  delete globals.window;
  delete globals.localStorage;
  delete globals.sessionStorage;
});

function withClassroom(store: DemoStore, title: string): DemoStore {
  const now = new Date().toISOString() as unknown as Date;
  store.classrooms.push({
    id: newDemoId(),
    createAt: now,
    updateAt: now,
    title,
    level: "Grade 1",
    isAchieved: false,
    order: 0,
    userId: store.user.id,
    schoolId: store.school.id,
  });
  return store;
}

test("newDemoId: 24 lowercase hex characters, different each call", () => {
  const ids = Array.from({ length: 200 }, () => newDemoId());
  for (const id of ids) assert.match(id, HEX_ID);
  assert.equal(new Set(ids).size, ids.length);
});

test("seedFirstSubject: an empty Free school with one demo teacher", () => {
  const seed = seedFirstSubject("en");
  assert.equal(seed.version, DEMO_STORE_VERSION);
  assert.equal(seed.topic, "first-subject");
  assert.equal(seed.language, "en");
  assert.equal(seed.school.plan, "FREE");
  assert.equal(seed.classrooms.length, 0);
  assert.equal(seed.students.length, 0);
  assert.equal(seed.subjects.length, 0);
  assert.equal(seed.studentOnSubjects.length, 0);
  assert.equal(seed.teacherOnSubjects.length, 0);
  assert.equal(seed.members.length, 1);
  assert.equal(seed.members[0].userId, seed.user.id);
  assert.equal(seed.members[0].schoolId, seed.school.id);
  assert.equal(seed.members[0].role, "ADMIN");
  assert.equal(seed.members[0].status, "ACCEPT");
  assert.equal(seed.user.language, "en");
  assert.equal(seed.user.favoritSchool, seed.school.id);
  assert.equal(seed.school.billingManagerId, seed.user.id);
  for (const id of [seed.user.id, seed.school.id, seed.members[0].id]) {
    assert.match(id, HEX_ID);
  }
  assert.equal(
    new Set([seed.user.id, seed.school.id, seed.members[0].id]).size,
    3,
  );
});

test("seedFirstSubject: Free-plan limits a new school gets from the server", () => {
  const { school } = seedFirstSubject("en");
  assert.equal(school.limitSchoolMember, 2);
  assert.equal(school.limitClassNumber, 3);
  assert.equal(school.limitSubjectNumber, 3);
  assert.equal(school.limitTotalStorage, 16106127360);
  assert.equal(school.totalStorage, 0);
});

test("seedFirstSubject: school title follows the language", () => {
  assert.equal(seedFirstSubject("en").school.title, "Tatuga Demo School");
  assert.equal(seedFirstSubject("th").school.title, "สาธิต Tatuga");
  assert.equal(seedFirstSubject("th").language, "th");
  assert.equal(seedFirstSubject("th").user.language, "th");
});

test("seedFirstSubject: survives JSON unchanged (what is seeded is what is reloaded)", () => {
  const seed = seedFirstSubject("th");
  assert.deepEqual(JSON.parse(JSON.stringify(seed)), seed);
});

test("sampleStudents: exactly 10, numbered 1..10, in the given classroom", () => {
  const classId = newDemoId();
  const schoolId = newDemoId();
  const students = sampleStudents("en", classId, schoolId);
  assert.equal(students.length, 10);
  assert.deepEqual(
    students.map((s) => s.number),
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
  );
  for (const student of students) {
    assert.match(student.id, HEX_ID);
    assert.equal(student.classId, classId);
    assert.equal(student.schoolId, schoolId);
    assert.ok(student.firstName.length > 0);
    assert.ok(student.lastName.length > 0);
    assert.ok(student.photo.length > 0);
    assert.match(student.firstName, /^[A-Za-z]+$/);
    assert.match(student.lastName, /^[A-Za-z]+$/);
  }
  assert.equal(new Set(students.map((s) => s.id)).size, 10);
  assert.deepEqual(JSON.parse(JSON.stringify(students)), students);
});

test("sampleStudents: Thai names for th", () => {
  const students = sampleStudents("th", newDemoId(), newDemoId());
  assert.equal(students.length, 10);
  const thai = /^[฀-๿.]+$/;
  for (const student of students) {
    assert.match(student.title, thai);
    assert.match(student.firstName, thai);
    assert.match(student.lastName, thai);
  }
});

test("loadDemoStore: seeds when nothing is stored, then keeps that seed", () => {
  const first = loadDemoStore("first-subject");
  assert.equal(first.school.plan, "FREE");
  assert.ok(local.map.has(STORE_KEY));
  const second = loadDemoStore("first-subject");
  assert.equal(second.school.id, first.school.id);
  assert.deepEqual(second, first);
  assert.equal(isDemoStorePersistent(), true);
});

test("loadDemoStore: seeds in the demo language when one is set", () => {
  enterDemo("first-subject", "th");
  const store = loadDemoStore("first-subject");
  assert.equal(store.language, "th");
  assert.equal(store.school.title, "สาธิต Tatuga");
});

test("loadDemoStore: returns a separate copy on every call", () => {
  const a = loadDemoStore("first-subject");
  withClassroom(a, "not saved");
  const b = loadDemoStore("first-subject");
  assert.equal(b.classrooms.length, 0);
});

test("saveDemoStore then loadDemoStore round-trips", () => {
  const store = withClassroom(loadDemoStore("first-subject"), "Room 1");
  saveDemoStore(store);
  const loaded = loadDemoStore("first-subject");
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(store)));
  assert.equal(loaded.classrooms[0].title, "Room 1");
  assert.equal(isDemoStorePersistent(), true);
});

test("a store from an older version is replaced by a fresh seed", () => {
  const old = withClassroom(seedFirstSubject("en"), "Old room");
  local.map.set(STORE_KEY, JSON.stringify({ ...old, version: 0 }));
  const loaded = loadDemoStore("first-subject");
  assert.equal(loaded.version, DEMO_STORE_VERSION);
  assert.equal(loaded.classrooms.length, 0);
  assert.notEqual(loaded.school.id, old.school.id);
  // the stale entry is overwritten, so the next load is stable
  assert.equal(loadDemoStore("first-subject").school.id, loaded.school.id);
});

test("corrupted JSON is replaced by a fresh seed", () => {
  local.map.set(STORE_KEY, "{not json");
  const loaded = loadDemoStore("first-subject");
  assert.equal(loaded.version, DEMO_STORE_VERSION);
  assert.equal(loaded.classrooms.length, 0);
  assert.equal(loaded.members.length, 1);
  assert.doesNotThrow(() => JSON.parse(local.map.get(STORE_KEY) as string));
});

test("valid JSON of the wrong shape is replaced by a fresh seed", () => {
  const good = seedFirstSubject("en");
  const broken: unknown[] = [
    null,
    42,
    "text",
    [],
    { version: DEMO_STORE_VERSION },
    { ...good, classrooms: "nope" },
    { ...good, school: null },
    { ...good, user: { id: 7 } },
    { ...good, topic: "another-topic" },
    { ...good, students: [null] },
    { ...good, members: [] },
    { ...good, members: [{ ...good.members[0], userId: newDemoId() }] },
  ];
  for (const value of broken) {
    local.map.set(STORE_KEY, JSON.stringify(value));
    const loaded = loadDemoStore("first-subject");
    assert.equal(loaded.version, DEMO_STORE_VERSION);
    assert.equal(loaded.topic, "first-subject");
    assert.match(loaded.school.id, HEX_ID);
    assert.notEqual(loaded.school.id, good.school.id);
    assert.equal(loaded.members[0].userId, loaded.user.id);
    assert.deepEqual(loaded.classrooms, []);
  }
});

test("when localStorage cannot be written the store lives in memory", () => {
  const full: FakeStorage = {
    getItem: () => null,
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
    removeItem: () => {},
  };
  installWindow(full);
  const store = withClassroom(loadDemoStore("first-subject"), "Kept in memory");
  assert.doesNotThrow(() => saveDemoStore(store));
  const loaded = loadDemoStore("first-subject");
  assert.equal(loaded.school.id, store.school.id);
  assert.equal(loaded.classrooms.length, 1);
  assert.equal(loaded.classrooms[0].title, "Kept in memory");
  assert.equal(isDemoStorePersistent(), false);
});

test("when localStorage cannot be read at all the demo still runs from memory", () => {
  globals.window = Object.defineProperty(
    { navigator: { language: "th-TH" } },
    "localStorage",
    {
      get() {
        throw new Error("SecurityError");
      },
    },
  );
  delete globals.localStorage;
  const first = loadDemoStore("first-subject");
  assert.equal(first.school.plan, "FREE");
  assert.equal(isDemoStorePersistent(), false);
  assert.doesNotThrow(() => saveDemoStore(withClassroom(first, "Room")));
  const second = loadDemoStore("first-subject");
  assert.equal(second.school.id, first.school.id);
  assert.equal(second.classrooms.length, 1);
  assert.doesNotThrow(() => resetDemoStore("first-subject"));
  assert.equal(loadDemoStore("first-subject").classrooms.length, 0);
});

test("an in-memory store wins over the stale localStorage copy", () => {
  const saved = withClassroom(loadDemoStore("first-subject"), "Saved room");
  saveDemoStore(saved);
  // storage fills up: reads still work, writes fail
  const stale = local;
  installWindow({
    getItem: stale.getItem,
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
    removeItem: stale.removeItem,
  });
  const next = withClassroom(loadDemoStore("first-subject"), "Second room");
  saveDemoStore(next);
  assert.equal(loadDemoStore("first-subject").classrooms.length, 2);
  assert.equal(isDemoStorePersistent(), false);
});

test("a full localStorage: a copy is kept in the tab until localStorage works again", () => {
  const session = memoryStorage();
  const full: FakeStorage = {
    getItem: () => null,
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
    removeItem: () => {},
  };
  installWindow(full, session);
  const store = withClassroom(loadDemoStore("first-subject"), "Room");
  saveDemoStore(store);
  assert.ok(session.map.has(STORE_KEY));

  assert.equal(
    JSON.parse(session.map.get(STORE_KEY) as string).school.id,
    store.school.id,
  );

  // Once localStorage works again the copy is dropped.
  installWindow(local, session);
  saveDemoStore(store);
  assert.equal(session.map.has(STORE_KEY), false);
  assert.ok(local.map.has(STORE_KEY));
  assert.equal(isDemoStorePersistent(), true);
});

test("the tab's copy is read when there is no in-memory store", () => {
  const session = memoryStorage();
  const kept = withClassroom(seedFirstSubject("en"), "From the tab copy");
  session.map.set(STORE_KEY, JSON.stringify(kept));
  installWindow(local, session);
  const loaded = loadDemoStore("first-subject");
  assert.equal(loaded.school.id, kept.school.id);
  assert.equal(loaded.classrooms[0].title, "From the tab copy");
  assert.equal(isDemoStorePersistent(), false);
});

test("peekDemoStore: the kept store, or null, and it never seeds", () => {
  assert.equal(peekDemoStore("first-subject"), null);
  assert.equal(local.map.has(STORE_KEY), false);
  const store = loadDemoStore("first-subject");
  assert.equal(peekDemoStore("first-subject")?.school.id, store.school.id);
  local.map.set(STORE_KEY, "{not json");
  assert.equal(peekDemoStore("first-subject"), null);
});

test("resetDemoStore: back to an empty seed with new ids, and persisted", () => {
  const before = withClassroom(loadDemoStore("first-subject"), "Room 1");
  saveDemoStore(before);
  const fresh = resetDemoStore("first-subject");
  assert.equal(fresh.classrooms.length, 0);
  assert.notEqual(fresh.school.id, before.school.id);
  assert.deepEqual(loadDemoStore("first-subject"), fresh);
});

test("resetDemoStore remembers the ids it replaced, across several resets", () => {
  const before = withClassroom(loadDemoStore("first-subject"), "Room 1");
  saveDemoStore(before);
  const first = resetDemoStore("first-subject");
  assert.ok(first.retiredIds?.includes(before.school.id));
  assert.ok(first.retiredIds?.includes(before.classrooms[0].id));
  const second = resetDemoStore("first-subject");
  assert.ok(second.retiredIds?.includes(before.school.id));
  assert.ok(second.retiredIds?.includes(first.school.id));
  assert.equal(second.retiredIds?.includes(second.school.id), false);
});

test("retireDemoIds: no duplicates, capped, and a damaged list is dropped on load", () => {
  const store = loadDemoStore("first-subject");
  retireDemoIds(store, ["a", "a", "b"]);
  assert.deepEqual(store.retiredIds, ["a", "b"]);
  retireDemoIds(
    store,
    Array.from({ length: 400 }, (_, index) => `id-${index}`),
  );
  assert.equal(store.retiredIds?.length, 300);
  assert.equal(store.retiredIds?.[299], "id-399");

  local.map.set(
    STORE_KEY,
    JSON.stringify({ ...seedFirstSubject("en"), retiredIds: [1, null] }),
  );
  const loaded = loadDemoStore("first-subject");
  assert.equal(loaded.retiredIds, undefined);
  assert.equal(loaded.classrooms.length, 0);
});

test("resetDemoStore keeps the language of the store it replaces", () => {
  const thai = seedFirstSubject("th");
  saveDemoStore(thai);
  // no demo language set in this tab, browser says English
  const fresh = resetDemoStore("first-subject");
  assert.equal(fresh.language, "th");
  assert.equal(fresh.school.title, "สาธิต Tatuga");
});

test("subscribers are called on save and reset, not after unsubscribe", () => {
  let calls = 0;
  const unsubscribe = subscribeDemoStore(() => {
    calls += 1;
  });
  const store = loadDemoStore("first-subject");
  assert.equal(calls, 0, "seeding on load is not a change to announce");
  saveDemoStore(store);
  assert.equal(calls, 1);
  resetDemoStore("first-subject");
  assert.equal(calls, 2);
  unsubscribe();
  saveDemoStore(store);
  assert.equal(calls, 2);
});

test("a subscriber that throws does not stop the save or the other subscribers", () => {
  let reached = 0;
  const offBad = subscribeDemoStore(() => {
    throw new Error("listener bug");
  });
  const offGood = subscribeDemoStore(() => {
    reached += 1;
  });
  const store = withClassroom(loadDemoStore("first-subject"), "Room");
  assert.doesNotThrow(() => saveDemoStore(store));
  assert.equal(reached, 1);
  assert.equal(loadDemoStore("first-subject").classrooms.length, 1);
  offBad();
  offGood();
});

test("no window at all (server): load, save and reset do not throw", () => {
  delete globals.window;
  delete globals.localStorage;
  delete globals.sessionStorage;
  const store = loadDemoStore("first-subject");
  assert.equal(store.school.plan, "FREE");
  assert.doesNotThrow(() => saveDemoStore(store));
  assert.doesNotThrow(() => resetDemoStore("first-subject"));
});

test("a localStorage stand-in keeps nothing: the copy goes to the tab and a reload finds the same school", () => {
  const session = memoryStorage();
  const win: Record<string, unknown> = {
    sessionStorage: session,
    navigator: { language: "en-US" },
  };
  Object.defineProperty(win, "localStorage", {
    configurable: true,
    get() {
      throw new Error("SecurityError");
    },
  });
  globals.window = win;
  delete globals.localStorage;
  assert.deepEqual(installDemoStorageShim(), ["localStorage"]);

  const store = withClassroom(loadDemoStore("first-subject"), "Room");
  saveDemoStore(store);
  assert.equal(isDemoStorePersistent(), false);
  assert.equal(
    JSON.parse(session.map.get(STORE_KEY) as string).classrooms[0].title,
    "Room",
  );

  // The next page load: a new, empty stand-in; the tab's copy is still there.
  Object.defineProperty(win, "localStorage", {
    configurable: true,
    get() {
      throw new Error("SecurityError");
    },
  });
  installDemoStorageShim();
  const reloaded = peekDemoStore("first-subject");
  assert.equal(reloaded?.school.id, store.school.id);
  assert.equal(reloaded?.classrooms.length, 1);
});

// ---- Topics 2-7: shared seed and the lists they added -------------------

const TOPIC_LISTS = [
  "attendanceRows",
  "attendances",
  "assignments",
  "fileOnAssignments",
  "studentOnAssignments",
  "fileOnStudentOnAssignments",
  "commentOnAssignments",
  "scoreOnStudents",
  "seenGuides",
] as const;

test("a stored topic-1 store from before topics 2-7 still loads, with empty new lists", () => {
  const old = withClassroom(seedFirstSubject("en"), "Kept room") as Partial<DemoStore>;
  for (const key of TOPIC_LISTS) delete old[key];
  local.map.set(STORE_KEY, JSON.stringify(old));
  const loaded = loadDemoStore("first-subject");
  assert.equal(loaded.school.id, old.school?.id);
  assert.equal(loaded.classrooms[0].title, "Kept room");
  for (const key of TOPIC_LISTS) assert.deepEqual(loaded[key], [], key);
});

test("a damaged new list replaces the store with a fresh seed", () => {
  const bad = { ...seedFirstSubject("en"), assignments: [{ title: "no id" }] };
  local.map.set(STORE_KEY, JSON.stringify(bad));
  assert.notEqual(loadDemoStore("first-subject").school.id, bad.school.id);
});

test("a damaged seenGuides list reads as empty without re-seeding", () => {
  const store = { ...seedFirstSubject("en"), seenGuides: [1, null] };
  local.map.set(STORE_KEY, JSON.stringify(store));
  const loaded = loadDemoStore("first-subject");
  assert.equal(loaded.school.id, store.school.id);
  assert.deepEqual(loaded.seenGuides, []);
});

test("seenGuides is kept across a reload and Start over clears it", () => {
  const store = loadDemoStore("first-subject");
  store.seenGuides.push("tool-wheel");
  saveDemoStore(store);
  assert.deepEqual(loadDemoStore("first-subject").seenGuides, ["tool-wheel"]);
  assert.deepEqual(resetDemoStore("first-subject").seenGuides, []);
});

test("every topic seeds its own store", () => {
  for (const topic of DEMO_TOPIC_IDS) {
    const store = loadDemoStore(topic);
    assert.equal(store.topic, topic);
    assert.equal(store.version, DEMO_STORE_VERSION);
    assert.deepEqual(loadDemoStore(topic), store, topic);
    for (const key of TOPIC_LISTS) assert.ok(Array.isArray(store[key]), `${topic} ${key}`);
  }
});

test("seedReadySubject: school, one classroom, 10 students, one subject with its defaults", () => {
  for (const lang of ["en", "th"] as const) {
    const store = seedReadySubject("give-points", lang);
    assert.equal(store.topic, "give-points");
    assert.equal(store.language, lang);
    assert.equal(store.school.plan, "FREE");
    assert.equal(store.classrooms.length, 1);
    assert.equal(store.students.length, 10);
    assert.equal(store.subjects.length, 1);
    const ready = readySubjectOf(store);
    assert.equal(ready.subject.classId, ready.classroom.id);
    assert.equal(ready.subject.educationYear, defaultEducationYear());
    assert.deepEqual(
      ready.studentOnSubjects.map((row) => row.number),
      ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
    );
    assert.deepEqual(
      ready.studentOnSubjects.map((row) => row.studentId),
      ready.students.map((student) => student.id),
    );
    assert.equal(store.teacherOnSubjects.length, 1);
    assert.equal(store.teacherOnSubjects[0].userId, store.user.id);
    // What POST /v1/subjects creates with a subject (Thailand: Thai sets).
    assert.equal(store.grades.length, 1);
    assert.equal(store.grades[0].subjectId, ready.subject.id);
    assert.equal(store.scoreOnSubjects.length, 8);
    assert.equal(store.attendanceTables.length, 1);
    assert.equal(store.attendanceTables[0].statusLists.length, 5);
    for (const key of TOPIC_LISTS) assert.deepEqual(store[key], [], key);
    // Every id a page may read is a Mongo-style id.
    for (const list of [store.classrooms, store.students, store.subjects, store.studentOnSubjects]) {
      for (const row of list) assert.match(row.id, HEX_ID);
    }
  }
  assert.equal(seedReadySubject("give-points", "th").subjects[0].title, "วิทยาศาสตร์");
  assert.equal(seedReadySubject("give-points", "en").subjects[0].title, "Science");
});

test("seedReadySubject: the attendance table is in the visitor's language for every topic", () => {
  for (const topic of ["take-attendance", "assign-and-grade", "give-points", "subject-tools", "grades-and-reports"] as const) {
    const en = seedReadySubject(topic, "en").attendanceTables[0];
    assert.equal(en.title, "Default", topic);
    assert.deepEqual(
      en.statusLists.map((s) => s.title),
      ["Present", "Late", "Sick", "Absent", "Holiday"],
      topic,
    );
    const th = seedReadySubject(topic, "th").attendanceTables[0];
    assert.equal(th.title, "ตารางเข้าเรียน", topic);
    assert.deepEqual(
      th.statusLists.map((s) => s.title),
      ["มาเรียน", "มาสาย", "ลาป่วย", "ขาดเรียน", "วันหยุด"],
      topic,
    );
  }
});

test("seedReadySubject: survives JSON unchanged", () => {
  const seed = seedReadySubject("take-attendance", "th");
  assert.deepEqual(JSON.parse(JSON.stringify(seed)), seed);
});

test("readySubjectUrl: the subject page, a tab, or the school once the subject is gone", () => {
  const store = seedReadySubject("grades-and-reports", "en");
  const subjectId = store.subjects[0].id;
  assert.equal(readySubjectUrl(store), `/subject/${subjectId}`);
  assert.equal(readySubjectUrl(store, "Grade"), `/subject/${subjectId}?menu=Grade`);
  store.subjects = [];
  assert.equal(readySubjectUrl(store), `/school/${store.school.id}`);
  assert.throws(() => readySubjectOf(store));
});
