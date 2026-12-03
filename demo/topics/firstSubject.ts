// Topic 1, "Your first subject": school dashboard -> create a classroom ->
// add students -> create the subject -> open it.

import { demoLanguageData as t } from "../../data/languages/demo";
import type { DemoRoute, DemoStep, DemoTopic } from "../guide";
import { queryValue } from "../guide";
import type { DemoStore } from "../store";

const SCHOOL_PAGE = "/school/[schoolId]";
const CLASSROOM_PAGE = "/classroom/[classroomId]";
const SUBJECT_PAGE = "/subject/[subjectId]";

// Menus as the pages read them (pages/school, pages/classroom).
const schoolMenu = (route: DemoRoute) => queryValue(route, "menu") || "School";
const classroomMenu = (route: DemoRoute) =>
  queryValue(route, "menu") || "Classroom";

function hasStudentInClassroom(store: DemoStore): boolean {
  const classIds = new Set(store.classrooms.map((classroom) => classroom.id));
  return store.students.some((student) => classIds.has(student.classId));
}

const steps: DemoStep[] = [
  {
    id: "open-classes",
    kind: "data",
    target: (route) => (route.pathname === SCHOOL_PAGE ? "menu-classes" : null),
    title: t.stepOpenClassesTitle,
    body: t.stepOpenClassesBody,
    // Anything made later proves the visitor found the Classes menu.
    isDone: (store, route) =>
      (route.pathname === SCHOOL_PAGE &&
        queryValue(route, "schoolId") === store.school.id &&
        queryValue(route, "menu") === "Classes") ||
      store.classrooms.length > 0 ||
      store.subjects.length > 0 ||
      hasStudentInClassroom(store),
  },
  {
    id: "create-classroom",
    kind: "data",
    target: (route) => {
      if (route.pathname !== SCHOOL_PAGE) return null;
      return schoolMenu(route) === "Classes" ? "create-classroom" : "menu-classes";
    },
    title: t.stepCreateClassroomTitle,
    body: t.stepCreateClassroomBody,
    isDone: (store) => store.classrooms.length >= 1,
  },
  {
    id: "add-students",
    kind: "data",
    target: (route) => {
      if (route.pathname === CLASSROOM_PAGE) {
        return classroomMenu(route) === "Classroom"
          ? "create-student"
          : "classroom-tab-classroom";
      }
      if (route.pathname === SCHOOL_PAGE) {
        return schoolMenu(route) === "Classes" ? "classroom-card" : "menu-classes";
      }
      return null;
    },
    title: t.stepAddStudentsTitle,
    body: t.stepAddStudentsBody,
    isDone: hasStudentInClassroom,
  },
  {
    id: "create-subject",
    kind: "data",
    target: (route) => {
      if (route.pathname === CLASSROOM_PAGE) {
        return classroomMenu(route) === "SubjectsClassroom"
          ? "create-subject"
          : "classroom-tab-subjectsclassroom";
      }
      if (route.pathname === SCHOOL_PAGE) {
        const menu = schoolMenu(route);
        if (menu === "Subjects") return "create-subject";
        if (menu === "Classes") return "classroom-card";
        return "menu-subjects";
      }
      return null;
    },
    title: t.stepCreateSubjectTitle,
    body: t.stepCreateSubjectBody,
    isDone: (store) => store.subjects.length >= 1,
  },
  {
    id: "open-subject",
    kind: "route",
    target: (route) => {
      if (route.pathname === CLASSROOM_PAGE) {
        return classroomMenu(route) === "SubjectsClassroom"
          ? "subject-card"
          : "classroom-tab-subjectsclassroom";
      }
      if (route.pathname === SCHOOL_PAGE) {
        return schoolMenu(route) === "Subjects" ? "subject-card" : "menu-subjects";
      }
      return null;
    },
    title: t.stepOpenSubjectTitle,
    body: t.stepOpenSubjectBody,
    isDone: (store, route) => {
      if (route.pathname !== SUBJECT_PAGE) return false;
      const subjectId = queryValue(route, "subjectId");
      return store.subjects.some((subject) => subject.id === subjectId);
    },
  },
];

export const firstSubjectTopic: DemoTopic = {
  id: "first-subject",
  title: t.topicFirstSubject,
  steps,
  startUrl: (store) => `/school/${store.school.id}`,
  finishTitle: t.finishTitle,
  finishBody: t.finishBody,
};
