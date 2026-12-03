import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dataStepsDone,
  guideProgress,
  hasSeenGuide,
  markGuideSeen,
  pendingSeenGuides,
  stepTarget,
  DemoRoute,
  DemoStep,
  DemoTopic,
} from "./guide";
import { DEMO_TOPIC_IDS } from "./mode";
import { getTopic, nextTopicId } from "./topics";
import { newDemoId } from "./ids";
import { DemoStore } from "./store";
import { sampleStudents, seedFirstSubject } from "./seeds/firstSubject";
import { Classroom, Subject } from "../interfaces";

const topic = getTopic("first-subject");

function schoolRoute(store: DemoStore, menu?: string): DemoRoute {
  return {
    pathname: "/school/[schoolId]",
    query: { schoolId: store.school.id, ...(menu ? { menu } : {}) },
  };
}

function addClassroom(store: DemoStore): Classroom {
  const classroom = {
    id: newDemoId(),
    title: "1/1",
    level: "Primary 1",
    schoolId: store.school.id,
  } as unknown as Classroom;
  store.classrooms.push(classroom);
  return classroom;
}

function addStudents(store: DemoStore, classroom: Classroom, count = 1) {
  store.students.push(
    ...sampleStudents("en", classroom.id, store.school.id).slice(0, count),
  );
}

function addSubject(store: DemoStore, classroom: Classroom): Subject {
  const subject = {
    id: newDemoId(),
    title: "Maths",
    classId: classroom.id,
    schoolId: store.school.id,
  } as unknown as Subject;
  store.subjects.push(subject);
  return subject;
}

const current = (store: DemoStore, route: DemoRoute) =>
  guideProgress(topic, store, route).currentStep?.id ?? null;

test("topic 1 has the five steps in order", () => {
  assert.deepEqual(
    topic.steps.map((step) => step.id),
    ["open-classes", "create-classroom", "add-students", "create-subject", "open-subject"],
  );
  for (const step of topic.steps) {
    for (const lang of ["en", "th"] as const) {
      assert.ok(step.title(lang).length > 0);
      assert.ok(step.body(lang).length > 0);
    }
  }
  assert.ok(topic.title("th").length > 0);
});

test("fresh seed on the school page: open-classes, 0 of 5", () => {
  const store = seedFirstSubject("en");
  const progress = guideProgress(topic, store, schoolRoute(store));
  assert.equal(progress.currentStep?.id, "open-classes");
  assert.equal(progress.doneCount, 0);
  assert.equal(progress.total, 5);
  assert.equal(progress.finished, false);
  assert.deepEqual(progress.doneIds, []);
});

test("menu=Classes moves on to create-classroom", () => {
  const store = seedFirstSubject("en");
  const progress = guideProgress(topic, store, schoolRoute(store, "Classes"));
  assert.equal(progress.currentStep?.id, "create-classroom");
  assert.deepEqual(progress.doneIds, ["open-classes"]);
});

test("menu=Classes on a different school does not count", () => {
  const store = seedFirstSubject("en");
  const route = { pathname: "/school/[schoolId]", query: { schoolId: newDemoId(), menu: "Classes" } };
  assert.equal(current(store, route), "open-classes");
});

test("classroom + student added: create-subject is current", () => {
  const store = seedFirstSubject("en");
  const classroom = addClassroom(store);
  assert.equal(current(store, schoolRoute(store, "Classes")), "add-students");
  addStudents(store, classroom);
  assert.equal(current(store, schoolRoute(store)), "create-subject");
});

test("a student of a classroom that no longer exists does not count", () => {
  const store = seedFirstSubject("en");
  addClassroom(store);
  const orphan = sampleStudents("en", newDemoId(), store.school.id)[0];
  store.students.push(orphan);
  assert.equal(current(store, schoolRoute(store, "Classes")), "add-students");
});

test("subject added while on the dashboard: open-subject current, open-classes done", () => {
  const store = seedFirstSubject("en");
  const classroom = addClassroom(store);
  addStudents(store, classroom, 3);
  addSubject(store, classroom);
  const progress = guideProgress(topic, store, schoolRoute(store));
  assert.equal(progress.currentStep?.id, "open-subject");
  assert.ok(progress.doneIds.includes("open-classes"));
  assert.equal(progress.doneCount, 4);
});

test("on the subject page: finished", () => {
  const store = seedFirstSubject("en");
  const classroom = addClassroom(store);
  addStudents(store, classroom);
  const subject = addSubject(store, classroom);
  const progress = guideProgress(topic, store, {
    pathname: "/subject/[subjectId]",
    query: { subjectId: subject.id },
  });
  assert.equal(progress.finished, true);
  assert.equal(progress.currentStep, null);
  assert.equal(progress.doneCount, 5);
});

test("a subject page for an id not in the store does not finish", () => {
  const store = seedFirstSubject("en");
  const classroom = addClassroom(store);
  addStudents(store, classroom);
  addSubject(store, classroom);
  const progress = guideProgress(topic, store, {
    pathname: "/subject/[subjectId]",
    query: { subjectId: newDemoId() },
  });
  assert.equal(progress.finished, false);
  assert.equal(progress.currentStep?.id, "open-subject");
});

test("deleting the only classroom after finishing un-ticks the steps", () => {
  const store = seedFirstSubject("en");
  const classroom = addClassroom(store);
  addStudents(store, classroom);
  const subject = addSubject(store, classroom);
  const route = { pathname: "/subject/[subjectId]", query: { subjectId: subject.id } };
  assert.equal(guideProgress(topic, store, route).finished, true);

  // Only the classroom goes: the subject page is still open and the subject
  // is still in the store, yet the route step must not count any more.
  store.classrooms = [];
  const progress = guideProgress(topic, store, route);
  assert.equal(progress.finished, false);
  assert.equal(progress.currentStep?.id, "create-classroom");
  assert.ok(!progress.doneIds.includes("open-subject"));

  // What the fake server really does: students and subjects go with it.
  store.students = [];
  store.subjects = [];
  assert.equal(current(store, schoolRoute(store, "Classes")), "create-classroom");
  // With nothing left, the dashboard starts over from the first step.
  assert.equal(current(store, schoolRoute(store)), "open-classes");
});

test("subject exists but no students: add-students is current", () => {
  const store = seedFirstSubject("en");
  const classroom = addClassroom(store);
  addSubject(store, classroom);
  const progress = guideProgress(topic, store, schoolRoute(store));
  assert.equal(progress.currentStep?.id, "add-students");
  assert.ok(progress.doneIds.includes("create-subject"));
  assert.ok(progress.doneIds.includes("open-classes"));
});

test("ring targets follow the page the visitor is on", () => {
  const store = seedFirstSubject("en");
  const steps = Object.fromEntries(topic.steps.map((step) => [step.id, step]));
  const classroomId = newDemoId();
  const classroomPage = (menu?: string): DemoRoute => ({
    pathname: "/classroom/[classroomId]",
    query: { classroomId, ...(menu ? { menu } : {}) },
  });

  assert.equal(stepTarget(steps["open-classes"], schoolRoute(store)), "menu-classes");
  assert.equal(stepTarget(steps["create-classroom"], schoolRoute(store)), "menu-classes");
  assert.equal(stepTarget(steps["create-classroom"], schoolRoute(store, "Classes")), "create-classroom");
  assert.equal(stepTarget(steps["add-students"], schoolRoute(store, "Classes")), "classroom-card");
  assert.equal(stepTarget(steps["add-students"], classroomPage()), "create-student");
  assert.equal(stepTarget(steps["add-students"], classroomPage("SubjectsClassroom")), "classroom-tab-classroom");
  assert.equal(stepTarget(steps["create-subject"], classroomPage()), "classroom-tab-subjectsclassroom");
  assert.equal(stepTarget(steps["create-subject"], classroomPage("SubjectsClassroom")), "create-subject");
  assert.equal(stepTarget(steps["create-subject"], schoolRoute(store, "Subjects")), "create-subject");
  assert.equal(stepTarget(steps["create-subject"], schoolRoute(store, "Classes")), "classroom-card");
  assert.equal(stepTarget(steps["open-subject"], classroomPage("SubjectsClassroom")), "subject-card");
  assert.equal(stepTarget(steps["open-subject"], classroomPage()), "classroom-tab-subjectsclassroom");
  assert.equal(stepTarget(steps["open-subject"], schoolRoute(store)), "menu-subjects");
  assert.equal(stepTarget(steps["open-subject"], schoolRoute(store, "Subjects")), "subject-card");
});

test("start URL is the demo school", () => {
  const store = seedFirstSubject("th");
  assert.equal(topic.startUrl(store), `/school/${store.school.id}`);
});

test("dataStepsDone: holds on any page while what was made exists, drops when it is deleted", () => {
  const store = seedFirstSubject("en");
  assert.equal(dataStepsDone(topic, guideProgress(topic, store, schoolRoute(store))), false);
  const classroom = addClassroom(store);
  addStudents(store, classroom);
  const subject = addSubject(store, classroom);
  const subjectRoute = {
    pathname: "/subject/[subjectId]",
    query: { subjectId: subject.id },
  };
  assert.equal(dataStepsDone(topic, guideProgress(topic, store, subjectRoute)), true);

  // Leaving the subject page un-finishes the topic (4 of 5) but nothing the
  // visitor made is gone: "keep exploring" must stay dismissed.
  const away = guideProgress(topic, store, schoolRoute(store, "Classes"));
  assert.equal(away.finished, false);
  assert.equal(dataStepsDone(topic, away), true);

  store.subjects = [];
  assert.equal(dataStepsDone(topic, guideProgress(topic, store, subjectRoute)), false);
});

// ---- "seen" steps --------------------------------------------------------

const text = () => "text";
const seenStep = (id: string, seen: string): DemoStep => ({
  id,
  kind: "seen",
  seen,
  target: null,
  title: text,
  body: text,
});

const toolsTopic: DemoTopic = {
  id: "subject-tools",
  title: text,
  startUrl: () => "/",
  finishTitle: text,
  finishBody: text,
  steps: [
    seenStep("open-tools", "tools-menu"),
    seenStep("open-wheel", "tool-wheel"),
    {
      id: "back-on-subject",
      kind: "route",
      target: null,
      title: text,
      body: text,
      isDone: (_store, route) => route.pathname === "/subject/[subjectId]",
    },
  ],
};

const subjectRoute: DemoRoute = {
  pathname: "/subject/[subjectId]",
  query: { subjectId: "0123456789abcdef01234567" },
};

test("seen step: not done until its name is recorded", () => {
  const store = seedFirstSubject("en");
  const progress = guideProgress(toolsTopic, store, subjectRoute);
  assert.equal(progress.currentStep?.id, "open-tools");
  assert.equal(progress.doneCount, 0);
  assert.deepEqual(pendingSeenGuides(toolsTopic, store), ["tools-menu", "tool-wheel"]);
});

test("markGuideSeen records a name once", () => {
  const store = seedFirstSubject("en");
  assert.equal(hasSeenGuide(store, "tools-menu"), false);
  assert.equal(markGuideSeen(store, "tools-menu"), true);
  assert.equal(markGuideSeen(store, "tools-menu"), false);
  assert.deepEqual(store.seenGuides, ["tools-menu"]);
  assert.equal(hasSeenGuide(store, "tools-menu"), true);
  assert.deepEqual(pendingSeenGuides(toolsTopic, store), ["tool-wheel"]);
});

test("seen steps count in any order, like data steps", () => {
  const store = seedFirstSubject("en");
  markGuideSeen(store, "tool-wheel");
  const progress = guideProgress(toolsTopic, store, subjectRoute);
  assert.deepEqual(progress.doneIds, ["open-wheel"]);
  assert.equal(progress.currentStep?.id, "open-tools");
  // The route step still waits for every earlier step.
  assert.ok(!progress.doneIds.includes("back-on-subject"));

  markGuideSeen(store, "tools-menu");
  const all = guideProgress(toolsTopic, store, subjectRoute);
  assert.equal(all.finished, true);
  assert.equal(all.doneCount, 3);
  assert.equal(all.total, 3);
});

test("seen steps survive JSON (a reload) and a store without seenGuides reads as nothing seen", () => {
  const store = seedFirstSubject("en");
  markGuideSeen(store, "tools-menu");
  const reloaded = JSON.parse(JSON.stringify(store)) as DemoStore;
  assert.ok(guideProgress(toolsTopic, reloaded, subjectRoute).doneIds.includes("open-tools"));

  const old = seedFirstSubject("en") as Partial<DemoStore>;
  delete old.seenGuides;
  assert.equal(guideProgress(toolsTopic, old as DemoStore, subjectRoute).doneCount, 0);
  assert.equal(markGuideSeen(old as DemoStore, "tools-menu"), true);
  assert.deepEqual(old.seenGuides, ["tools-menu"]);
});

test("dataStepsDone counts seen steps and ignores route steps", () => {
  const store = seedFirstSubject("en");
  markGuideSeen(store, "tools-menu");
  const away: DemoRoute = { pathname: "/school/[schoolId]", query: {} };
  assert.equal(dataStepsDone(toolsTopic, guideProgress(toolsTopic, store, away)), false);
  markGuideSeen(store, "tool-wheel");
  const progress = guideProgress(toolsTopic, store, away);
  assert.equal(progress.finished, false);
  assert.equal(dataStepsDone(toolsTopic, progress), true);
});

// ---- Every topic ---------------------------------------------------------

test("every topic: progress counts its own steps (n of N)", () => {
  for (const id of DEMO_TOPIC_IDS) {
    const topic = getTopic(id);
    assert.equal(topic.id, id);
    const store = seedFirstSubject("en");
    const progress = guideProgress(topic, store, schoolRoute(store));
    assert.equal(progress.total, topic.steps.length, id);
    assert.ok(progress.total > 0, id);
    assert.equal(new Set(topic.steps.map((step) => step.id)).size, topic.steps.length, id);
    for (const lang of ["en", "th"] as const) {
      assert.ok(topic.title(lang).length > 0, id);
      assert.ok(topic.finishTitle(lang).length > 0, id);
      assert.ok(topic.finishBody(lang).length > 0, id);
    }
  }
});

test("nextTopicId follows the how-to order and ends after the last topic", () => {
  assert.equal(nextTopicId("first-subject"), "take-attendance");
  assert.equal(nextTopicId("take-attendance"), "assign-and-grade");
  assert.equal(nextTopicId("assign-and-grade"), "make-a-quiz");
  assert.equal(nextTopicId("make-a-quiz"), "give-points");
  assert.equal(nextTopicId("give-points"), "subject-tools");
  assert.equal(nextTopicId("subject-tools"), "grades-and-reports");
  assert.equal(nextTopicId("grades-and-reports"), null);
});
