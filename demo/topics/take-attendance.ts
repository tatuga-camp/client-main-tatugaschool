// Topic "take-attendance": open Attendance -> open the checker -> mark the
// class (someone late or absent) and save -> find the new column in the
// table -> change one student's status afterwards.
//
// Everything is judged from the store and the route. The one exception is
// opening the checker, a popup that makes nothing until it is saved: a
// "seen" step (data-guide="attendance-checker" on the checker for a new
// class, components/subject/AttendanceChecker.tsx). The record popup's Save
// button is "attendance-record-save" (components/subject/AttendanceView.tsx).

import { takeAttendanceLanguage as t } from "../../data/languages/demo/take-attendance";
import type { Attendance, AttendanceRow } from "../../interfaces";
import type { DemoRoute, DemoStep, DemoTopic } from "../guide";
import { queryValue } from "../guide";
import { readySubjectUrl } from "../seeds/readySubject";
import type { DemoStore } from "../store";

const SUBJECT_PAGE = "/subject/[subjectId]";

/** The status the checker leaves on a student nobody marked. */
const UNMARKED = "UNKNOW";

/** "Present" of the server's default tables; any other status is late, absent, sick... */
const PRESENT_TITLES = ["Present", "มาเรียน"];

const time = (value: unknown): number => Date.parse(String(value));

const isMarked = (status: string | undefined): status is string =>
  !!status && status !== UNMARKED;

function onSubjectPage(store: DemoStore, route: DemoRoute): boolean {
  if (route.pathname !== SUBJECT_PAGE) return false;
  const subjectId = queryValue(route, "subjectId");
  return store.subjects.some((subject) => subject.id === subjectId);
}

function onAttendanceMenu(store: DemoStore, route: DemoRoute): boolean {
  return onSubjectPage(store, route) && queryValue(route, "menu") === "Attendance";
}

/** Rows whose table and subject still exist (a deleted subject leaves its rows behind). */
function liveRows(store: DemoStore): AttendanceRow[] {
  const subjectIds = new Set(store.subjects.map((subject) => subject.id));
  const tableIds = new Set(
    store.attendanceTables
      .filter((table) => subjectIds.has(table.subjectId))
      .map((table) => table.id),
  );
  return store.attendanceRows.filter((row) => tableIds.has(row.attendanceTableId));
}

function attendancesOf(store: DemoStore, row: AttendanceRow): Attendance[] {
  const enrolled = new Set(store.studentOnSubjects.map((s) => s.id));
  return store.attendances.filter(
    (a) => a.attendanceRowId === row.id && enrolled.has(a.studentOnSubjectId),
  );
}

/**
 * A class the visitor checked in: made after the demo was set up (the seed's
 * classes are from earlier days), with at least one student marked something
 * other than present.
 */
export function hasTakenAttendance(store: DemoStore): boolean {
  const setUpAt = time(store.school.createAt);
  return liveRows(store).some(
    (row) =>
      time(row.createAt) >= setUpAt &&
      attendancesOf(store, row).some(
        (a) => isMarked(a.status) && !PRESENT_TITLES.includes(a.status),
      ),
  );
}

/**
 * Some student's status was changed after the class was saved. Saving the
 * checker stamps every record it changes with one time; a later change (the
 * record popup, or the checker again) stamps a later one. So: a marked
 * record newer than the first save of its class.
 */
export function hasChangedStatus(store: DemoStore): boolean {
  return liveRows(store).some((row) => {
    const records = attendancesOf(store, row);
    const created = time(row.createAt);
    const saves = records
      .map((a) => time(a.updateAt))
      .filter((stamp) => stamp > created);
    if (saves.length === 0) return false;
    const firstSave = Math.min(...saves);
    return records.some((a) => isMarked(a.status) && time(a.updateAt) > firstSave);
  });
}

// The way into the checker: the footer's Attendance item, which is there
// only while its menu is open (the open menu covers the group's button),
// else the group's button.
const OPEN_CHECKER = ["footer-attendance", "footer-group-attendance"];

const steps: DemoStep[] = [
  {
    id: "open-attendance",
    kind: "data",
    target: (route) => (route.pathname === SUBJECT_PAGE ? "menu-attendance" : null),
    title: t.stepOpenAttendanceTitle,
    body: t.stepOpenAttendanceBody,
    // Taking or changing attendance later proves the visitor got there.
    isDone: (store, route) =>
      onAttendanceMenu(store, route) ||
      hasTakenAttendance(store) ||
      hasChangedStatus(store),
  },
  {
    id: "open-checker",
    kind: "seen",
    seen: "attendance-checker",
    target: (route) => (route.pathname === SUBJECT_PAGE ? OPEN_CHECKER : null),
    title: t.stepOpenCheckerTitle,
    body: t.stepOpenCheckerBody,
  },
  {
    id: "take-attendance",
    kind: "data",
    // Inside the checker; when it is closed the footer opens it again.
    target: (route) =>
      route.pathname === SUBJECT_PAGE
        ? ["attendance-checker-save", ...OPEN_CHECKER]
        : null,
    title: t.stepTakeAttendanceTitle,
    body: t.stepTakeAttendanceBody,
    isDone: hasTakenAttendance,
  },
  {
    id: "see-column",
    kind: "route",
    target: (route) => {
      if (route.pathname !== SUBJECT_PAGE) return null;
      return queryValue(route, "menu") === "Attendance"
        ? "attendance-latest-column"
        : "menu-attendance";
    },
    title: t.stepSeeColumnTitle,
    body: t.stepSeeColumnBody,
    isDone: (store, route) =>
      onAttendanceMenu(store, route) || hasChangedStatus(store),
  },
  {
    id: "change-status",
    kind: "data",
    target: (route) => {
      if (route.pathname !== SUBJECT_PAGE) return null;
      // The record popup's Save button while it is open (it covers the
      // table), else a cell of the newest column, which opens it.
      return queryValue(route, "menu") === "Attendance"
        ? ["attendance-record-save", "attendance-latest-cell"]
        : "menu-attendance";
    },
    title: t.stepChangeStatusTitle,
    body: t.stepChangeStatusBody,
    isDone: hasChangedStatus,
  },
];

export const takeAttendanceTopic: DemoTopic = {
  id: "take-attendance",
  title: t.topicTitle,
  steps,
  startUrl: (store) => readySubjectUrl(store),
  finishTitle: t.finishTitle,
  finishBody: t.finishBody,
};
