// Topic "give-points": Give points in class.
//
// On the subject's Students tab the visitor opens a student, gives one point
// from the score list, then selects several students (or the whole class)
// and gives points to all of them at once. Steps follow the store: points
// that exist (for students still on the roster), plus two "seen" steps for the
// client-only windows (the points window, the select mode).
// See docs/superpowers/specs/2026-12-02-how-to-topics-2-7.md.

import { givePointsLanguage as t } from "../../data/languages/demo/give-points";
import type { DemoStep, DemoTopic } from "../guide";
import { readySubjectUrl } from "../seeds/readySubject";
import type { DemoStore } from "../store";

/** How many different students must have points for "several at once". */
export const SEVERAL_STUDENTS = 3;

/** Ids of the students (roster rows) that have been given points and still exist. */
function studentsWithPoints(store: DemoStore): Set<string> {
  const roster = new Set(store.studentOnSubjects.map((row) => row.id));
  const ids = new Set<string>();
  for (const score of store.scoreOnStudents ?? []) {
    if (roster.has(score.studentOnSubjectId)) ids.add(score.studentOnSubjectId);
  }
  return ids;
}

// The Students / Groups switch above the roster (grade/GradeSegmentedControl.tsx)
// names only the view that is not shown: "segment-students" exists while the
// groups are open, where there are no cards and no Select several button.
// Last in every step: the way back.
const BACK_TO_STUDENTS = "segment-students";

const steps: DemoStep[] = [
  {
    id: "open-student",
    kind: "seen",
    seen: "score-panel",
    target: ["student-card", BACK_TO_STUDENTS],
    title: t.stepOpenStudentTitle,
    body: t.stepOpenStudentBody,
  },
  {
    id: "give-one",
    kind: "data",
    // The Give button of the points window; once that is closed, a card
    // opens it again. (The first name on screen and not covered is ringed.)
    target: ["give-points", "student-card", BACK_TO_STUDENTS],
    title: t.stepGiveOneTitle,
    body: t.stepGiveOneBody,
    isDone: (store) => studentsWithPoints(store).size >= 1,
  },
  {
    id: "select-several",
    kind: "seen",
    seen: "select-bar",
    target: ["select-several", BACK_TO_STUDENTS],
    title: t.stepSelectSeveralTitle,
    body: t.stepSelectSeveralBody,
  },
  {
    id: "give-several",
    kind: "data",
    // The Give points button of the select bar, then the Give button of the
    // points window; out of select mode, the button that enters it again.
    target: ["give-points", "select-several", BACK_TO_STUDENTS],
    title: t.stepGiveSeveralTitle,
    body: t.stepGiveSeveralBody,
    isDone: (store) => studentsWithPoints(store).size >= SEVERAL_STUDENTS,
  },
];

export const givePointsTopic: DemoTopic = {
  id: "give-points",
  title: t.topicTitle,
  steps,
  startUrl: (store) => readySubjectUrl(store),
  finishTitle: t.finishTitle,
  finishBody: t.finishBody,
};
