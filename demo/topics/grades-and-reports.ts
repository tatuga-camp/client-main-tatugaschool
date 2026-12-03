// Topic "grades-and-reports": Grades and reports. The sample subject already
// has three marked assignments, bonus points and attendance, so the Grade
// table is full. The visitor opens the Grade menu, opens the grade settings,
// changes the grade ranges (the grades in the table follow), then opens one
// student's report.
//
// Excel export and the public share link answer "Not available in the demo"
// (no route registered for them).

import { gradesAndReportsLanguage as t } from "../../data/languages/demo/grades-and-reports";
import type { GradeRule } from "../../interfaces";
import { defaultGradeRule } from "../../utils/grade";
import type { DemoRoute, DemoStep, DemoTopic } from "../guide";
import { queryValue } from "../guide";
import { readySubjectUrl } from "../seeds/readySubject";
import type { DemoStore } from "../store";

const SUBJECT_PAGE = "/subject/[subjectId]";

// data-guide names on the real screens:
// - "menu-grade": the subject sidebar's Grade item (components/Sidebar.tsx).
// - "grade-setting": the Grade Setting button above the table AND the Update
//   button inside the settings popup (components/subject/Grade.tsx,
//   GradeSetting.tsx). While the popup is open it covers the first, so the
//   ring lands on Update; once it is closed, back on Grade Setting.
// - "grade-setting-form": the settings popup itself (a client-only screen).
// - "grade-report": a student row's name cell, which holds the links to
//   their report (components/subject/grade/GradeStudentCell.tsx); the first
//   row is ringed. The whole cell, because the report icon stays invisible
//   until the pointer is over the row.
// - "student-report": the report itself, once it has loaded
//   (pages/subject/[subjectId]/reports/[studentOnSubjectId].tsx). The report
//   opens in a tab of its own, so this is a "seen" step: the report tab
//   records it in the store, and the tab left on the Grade menu finishes too.
export const GRADE_SETTING_FORM = "grade-setting-form";
export const STUDENT_REPORT = "student-report";

function isOnSubjectPage(store: DemoStore, route: DemoRoute): boolean {
  if (route.pathname !== SUBJECT_PAGE) return false;
  const subjectId = queryValue(route, "subjectId");
  return store.subjects.some((subject) => subject.id === subjectId);
}

const onGradeMenu = (route: DemoRoute) =>
  route.pathname === SUBJECT_PAGE && queryValue(route, "menu") === "Grade";

function sortedRules(rules: GradeRule[]): string {
  return JSON.stringify(
    [...rules]
      .map((rule) => [Number(rule.min), Number(rule.max), String(rule.grade)])
      .sort((a, b) => Number(a[0]) - Number(b[0])),
  );
}

const DEFAULT_RULES = sortedRules(defaultGradeRule);

/** True when a subject of the store has grade ranges other than the server's defaults. */
export function hasChangedGradeRanges(store: DemoStore): boolean {
  const subjectIds = new Set(store.subjects.map((subject) => subject.id));
  return store.grades.some(
    (grade) =>
      subjectIds.has(grade.subjectId) &&
      Array.isArray(grade.gradeRules) &&
      sortedRules(grade.gradeRules) !== DEFAULT_RULES,
  );
}

/** Ring `name` on the Grade menu, the menu item on another subject tab, nothing elsewhere. */
const onGrade = (name: string | string[]) => (route: DemoRoute) => {
  if (route.pathname !== SUBJECT_PAGE) return null;
  return onGradeMenu(route) ? name : "menu-grade";
};

// The Grade menu's Table / Ranking switch (grade/GradeSegmentedControl.tsx)
// names only the view that is not shown: "segment-table" exists while the
// ranking is open, where the table's rows are gone.
const BACK_TO_TABLE = "segment-table";

const steps: DemoStep[] = [
  {
    id: "open-grade",
    kind: "data",
    target: (route) =>
      route.pathname === SUBJECT_PAGE && !onGradeMenu(route) ? "menu-grade" : null,
    title: t.stepOpenGradeTitle,
    body: t.stepOpenGradeBody,
    // Being on the Grade menu, or changed grade ranges (made there), shows
    // the visitor found it; the report opens in a tab of its own.
    isDone: (store, route) =>
      (onGradeMenu(route) && isOnSubjectPage(store, route)) ||
      hasChangedGradeRanges(store),
  },
  {
    id: "open-grade-setting",
    kind: "seen",
    seen: GRADE_SETTING_FORM,
    target: onGrade("grade-setting"),
    title: t.stepOpenSettingTitle,
    body: t.stepOpenSettingBody,
  },
  {
    id: "change-grade-ranges",
    kind: "data",
    target: onGrade("grade-setting"),
    title: t.stepChangeRangesTitle,
    body: t.stepChangeRangesBody,
    isDone: hasChangedGradeRanges,
  },
  {
    id: "open-report",
    kind: "seen",
    seen: STUDENT_REPORT,
    target: onGrade(["grade-report", BACK_TO_TABLE]),
    title: t.stepOpenReportTitle,
    body: t.stepOpenReportBody,
  },
];

export const gradesAndReportsTopic: DemoTopic = {
  id: "grades-and-reports",
  title: t.topicTitle,
  steps,
  startUrl: (store) => readySubjectUrl(store),
  finishTitle: t.finishTitle,
  finishBody: t.finishBody,
};
