// Topic "assign-and-grade": Assign and grade work.
//
// Classwork -> create and publish an assignment -> assign it to students ->
// open the prepared Homework 1's Student Work -> open a handed-in work ->
// score it and mark it reviewed.
//
// Every step is judged from the demo data or the page, never from clicks
// (see demo/guide.ts). "Open a handed-in work" is the one client-only screen
// (the grading panel is component state, the URL does not change), so it is
// a "seen" step on the panel's data-guide name.
//
// Which assignment is which, without ids kept anywhere: the prepared homework
// is the one students have handed work in for (demo students cannot hand in,
// and teachers cannot delete a student's files in the demo), so a published
// assignment with no handed-in work is one the visitor made.

import { assignAndGradeLanguage as t } from "../../data/languages/demo/assign-and-grade";
import type { DemoRoute, DemoStep, DemoTopic } from "../guide";
import { queryValue } from "../guide";
import { readySubjectUrl } from "../seeds/readySubject";
import {
  filesOfStudentWork,
  findLiveAssignment,
  findSubject,
  hasHandedInWork,
  studentWorkOf,
} from "../server/handlers/topics/assign-and-grade";
import { DemoStore, peekDemoStore } from "../store";
import type { Assignment } from "../../interfaces";

const SUBJECT_PAGE = "/subject/[subjectId]";
const ASSIGNMENT_PAGE = "/subject/[subjectId]/assignment/[assignmentId]";

/** The `data-guide` name on the grading panel of a handed-in work (components/subject/ClassStudentWork.tsx). */
export const HANDED_IN_WORK_PANEL = "student-work-handed-in";

// Menus as the pages read them.
const subjectMenu = (route: DemoRoute) => queryValue(route, "menu") || "Subject";
const assignmentMenu = (route: DemoRoute) =>
  queryValue(route, "menu") || "classwork";

/** A published assignment the visitor made (see the note at the top). */
function isNewAssignment(store: DemoStore, assignment: Assignment): boolean {
  return (
    assignment.type === "Assignment" &&
    assignment.status === "Published" &&
    !!findLiveAssignment(store, assignment.id) &&
    !hasHandedInWork(store, assignment.id)
  );
}

function newAssignments(store: DemoStore): Assignment[] {
  return store.assignments.filter((assignment) =>
    isNewAssignment(store, assignment),
  );
}

/** A handed-in work is marked reviewed with a score (0 counts: the status changes all the same). */
function hasGradedWork(store: DemoStore): boolean {
  return store.assignments.some(
    (assignment) =>
      !!findLiveAssignment(store, assignment.id) &&
      studentWorkOf(store, assignment.id).some(
        (row) =>
          row.status === "REVIEWD" &&
          typeof row.score === "number" &&
          filesOfStudentWork(store, row.id).length > 0,
      ),
  );
}

/** The assignment in the URL, while it is in the store. */
function routeAssignment(
  store: DemoStore,
  route: DemoRoute,
): Assignment | undefined {
  if (route.pathname !== ASSIGNMENT_PAGE) return undefined;
  return findLiveAssignment(store, queryValue(route, "assignmentId"));
}

// Ring targets get only the route, so the page's assignment is looked up in
// the stored demo data. Read-only; null outside the browser or without a store.
function storedDemo(): DemoStore | null {
  try {
    return peekDemoStore("assign-and-grade");
  } catch {
    return null;
  }
}

function routeHasHandedInWork(route: DemoRoute): boolean {
  const store = storedDemo();
  const assignment = store && routeAssignment(store, route);
  return !!store && !!assignment && hasHandedInWork(store, assignment.id);
}

function routeIsNewAssignment(route: DemoRoute): boolean {
  const store = storedDemo();
  const assignment = store && routeAssignment(store, route);
  return !!store && !!assignment && isNewAssignment(store, assignment);
}

/** The way to a handed-in work of Homework 1, from wherever the visitor is. */
function towardsHandedInWork(route: DemoRoute): string | null {
  if (route.pathname === SUBJECT_PAGE) {
    return subjectMenu(route) === "Classwork"
      ? "classwork-card-with-work"
      : "menu-classwork";
  }
  if (route.pathname === ASSIGNMENT_PAGE) {
    if (!routeHasHandedInWork(route)) return "assignment-back";
    return assignmentMenu(route) === "studentwork"
      ? "view-handed-in-work"
      : "assignment-tab-studentwork";
  }
  return null;
}

const steps: DemoStep[] = [
  {
    id: "open-classwork",
    kind: "data",
    target: (route) =>
      route.pathname === SUBJECT_PAGE && subjectMenu(route) !== "Classwork"
        ? "menu-classwork"
        : null,
    title: t.stepOpenClassworkTitle,
    body: t.stepOpenClassworkBody,
    // On Classwork or one of its assignments, or anything made there later.
    isDone: (store, route) =>
      (route.pathname === SUBJECT_PAGE &&
        subjectMenu(route) === "Classwork" &&
        !!findSubject(store, queryValue(route, "subjectId"))) ||
      !!routeAssignment(store, route) ||
      newAssignments(store).length > 0 ||
      hasGradedWork(store),
  },
  {
    id: "create-assignment",
    kind: "data",
    target: (route) => {
      if (route.pathname === SUBJECT_PAGE) {
        // The Create Classwork button, then the form's Publish button: both
        // carry the name, and only the one not under the form gets the ring.
        return subjectMenu(route) === "Classwork"
          ? "create-classwork"
          : "menu-classwork";
      }
      if (route.pathname === ASSIGNMENT_PAGE) return "assignment-back";
      return null;
    },
    title: t.stepCreateAssignmentTitle,
    body: t.stepCreateAssignmentBody,
    isDone: (store) => newAssignments(store).length > 0,
  },
  {
    id: "assign-students",
    kind: "data",
    target: (route) => {
      if (route.pathname === ASSIGNMENT_PAGE) {
        if (assignmentMenu(route) === "manageassigning") return "assign-all";
        return routeIsNewAssignment(route)
          ? "assignment-tab-manageassigning"
          : "assignment-back";
      }
      if (route.pathname === SUBJECT_PAGE) {
        return subjectMenu(route) === "Classwork"
          ? "classwork-card"
          : "menu-classwork";
      }
      return null;
    },
    title: t.stepAssignStudentsTitle,
    body: t.stepAssignStudentsBody,
    isDone: (store) =>
      newAssignments(store).some((assignment) =>
        studentWorkOf(store, assignment.id).some((row) => row.isAssigned),
      ),
  },
  {
    id: "open-student-work",
    kind: "data",
    target: towardsHandedInWork,
    title: t.stepOpenStudentWorkTitle,
    body: t.stepOpenStudentWorkBody,
    // On the Student Work tab of an assignment with handed-in work, or
    // graded one already.
    isDone: (store, route) => {
      const assignment = routeAssignment(store, route);
      return (
        (!!assignment &&
          assignmentMenu(route) === "studentwork" &&
          hasHandedInWork(store, assignment.id)) ||
        hasGradedWork(store)
      );
    },
  },
  {
    id: "open-handed-in-work",
    kind: "seen",
    seen: HANDED_IN_WORK_PANEL,
    target: towardsHandedInWork,
    title: t.stepOpenHandedInWorkTitle,
    body: t.stepOpenHandedInWorkBody,
  },
  {
    id: "grade-work",
    kind: "data",
    // The Review Work button carries the name only in the panel of a
    // handed-in work. While no such panel is open (after a reload, or with
    // another student chosen) the ring goes to the way into one.
    target: (route) =>
      route.pathname === ASSIGNMENT_PAGE &&
      assignmentMenu(route) === "studentwork" &&
      routeHasHandedInWork(route)
        ? ["review-work", "view-handed-in-work"]
        : towardsHandedInWork(route),
    title: t.stepGradeWorkTitle,
    body: t.stepGradeWorkBody,
    isDone: hasGradedWork,
  },
];

export const assignAndGradeTopic: DemoTopic = {
  id: "assign-and-grade",
  title: t.topicTitle,
  steps,
  startUrl: (store) => readySubjectUrl(store),
  finishTitle: t.finishTitle,
  finishBody: t.finishBody,
};
