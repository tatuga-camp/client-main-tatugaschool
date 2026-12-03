// Seed for topic "grades-and-reports": the prepared sample subject
// (seedReadySubject) plus a term's worth of marked work, so the Grade table
// is full: three published assignments marked for all 10 students, a few
// bonus points and two attendance checks.
//
// The totals are spread over every grade, and two students sit at 80-84, so
// raising the start of grade 4 to 85 (the step's suggestion) visibly changes
// their grade from 4 to 3.5.

import { gradesAndReportsLanguage as t } from "../../data/languages/demo/grades-and-reports";
import type {
  Assignment,
  Attendance,
  AttendanceRow,
  ScoreOnStudent,
  StudentOnAssignment,
} from "../../interfaces";
import { newDemoId } from "../ids";
import { timestamp } from "../server/responses";
import type { DemoStore } from "../store";
import { readySubjectOf, seedReadySubject } from "./readySubject";

const DAY = 24 * 60 * 60 * 1000;

/** Scores of students 1-10 (by number) in each assignment. */
const ASSIGNMENTS = [
  {
    title: t.assignmentWorksheet,
    maxScore: 30,
    daysAgo: 21,
    scores: [28, 26, 25, 24, 22, 21, 19, 17, 15, 13],
  },
  {
    title: t.assignmentQuiz,
    maxScore: 30,
    daysAgo: 14,
    scores: [27, 25, 24, 22, 21, 20, 18, 16, 15, 12],
  },
  {
    title: t.assignmentProject,
    maxScore: 40,
    daysAgo: 7,
    scores: [36, 33, 32, 30, 29, 27, 25, 24, 22, 20],
  },
];

/** Bonus points: [student number, index of the subject's point item]. */
const POINTS: [number, number][] = [
  [1, 0],
  [3, 3],
  [7, 5],
];

/** Attendance checks: days ago, and the students (by number) not present. */
const CHECKS: { daysAgo: number; others: Record<number, number> }[] = [
  // Status index in the table's list: 1 late, 3 absent.
  { daysAgo: 8, others: { 5: 1 } },
  { daysAgo: 1, others: { 8: 3 } },
];

const iso = (date: Date) => date.toISOString();

export function seedGradesAndReports(language: "en" | "th"): DemoStore {
  const store = seedReadySubject("grades-and-reports", language);
  const { subject, studentOnSubjects } = readySubjectOf(store);
  const now = timestamp();
  const today = Date.now();
  const owner = { subjectId: subject.id, schoolId: subject.schoolId };

  // As POST /v1/assignments makes a published, marked Assignment.
  ASSIGNMENTS.forEach((spec, index) => {
    const begin = new Date(today - spec.daysAgo * DAY);
    const assignment: Assignment = {
      id: newDemoId(),
      createAt: iso(begin) as unknown as Date,
      updateAt: now,
      title: spec.title(language),
      description: t.assignmentDescription(language),
      maxScore: spec.maxScore,
      weight: null,
      beginDate: iso(begin),
      dueDate: iso(new Date(begin.getTime() + 5 * DAY)),
      order: index + 1,
      status: "Published",
      type: "Assignment",
      allowStudentViewScore: true,
      tags: [],
      ...owner,
    };
    store.assignments.push(assignment);

    studentOnSubjects.forEach((row, n) => {
      const reviewed = new Date(begin.getTime() + 6 * DAY);
      const work: StudentOnAssignment = {
        id: newDemoId(),
        createAt: iso(begin) as unknown as Date,
        updateAt: iso(reviewed) as unknown as Date,
        title: row.title,
        firstName: row.firstName,
        lastName: row.lastName,
        photo: row.photo,
        blurHash: row.blurHash,
        number: row.number,
        score: spec.scores[n] ?? 0,
        body: "",
        isAssigned: true,
        status: "REVIEWD",
        completedAt: iso(new Date(begin.getTime() + 4 * DAY)),
        reviewdAt: iso(reviewed),
        studentId: row.studentId,
        assignmentId: assignment.id,
        studentOnSubjectId: row.id,
        ...owner,
      };
      store.studentOnAssignments.push(work);
    });
  });

  // As POST /v1/score-on-students gives a point, which also raises the
  // student's total (studentOnSubject.totalSpeicalScore).
  const items = store.scoreOnSubjects.filter(
    (item) => item.subjectId === subject.id,
  );
  for (const [number, itemIndex] of POINTS) {
    const row = studentOnSubjects[number - 1];
    const item = items[itemIndex];
    if (!row || !item) continue;
    const point: ScoreOnStudent = {
      id: newDemoId(),
      createAt: now,
      updateAt: now,
      score: item.score,
      title: item.title,
      icon: item.icon,
      scoreOnSubjectId: item.id,
      studentId: row.studentId,
      studentOnSubjectId: row.id,
      ...owner,
    };
    store.scoreOnStudents.push(point);
    const stored = store.studentOnSubjects.find((s) => s.id === row.id);
    if (stored) {
      stored.totalSpeicalScore = (stored.totalSpeicalScore ?? 0) + item.score;
    }
  }

  // Two checks in the subject's attendance table, one row each.
  const table = store.attendanceTables.find(
    (candidate) => candidate.subjectId === subject.id,
  );
  if (table) {
    const statuses = table.statusLists;
    for (const check of CHECKS) {
      const start = new Date(today - check.daysAgo * DAY);
      start.setHours(8, 30, 0, 0);
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      const row: AttendanceRow = {
        id: newDemoId(),
        createAt: iso(start),
        updateAt: iso(start),
        startDate: iso(start),
        endDate: iso(end),
        note: "",
        type: "NORMAL",
        attendanceTableId: table.id,
        ...owner,
      };
      store.attendanceRows.push(row);
      studentOnSubjects.forEach((student) => {
        const statusIndex = check.others[Number(student.number)] ?? 0;
        const attendance: Attendance = {
          id: newDemoId(),
          createAt: iso(start) as unknown as Date,
          updateAt: iso(start) as unknown as Date,
          startDate: iso(start) as unknown as Date,
          endDate: iso(end) as unknown as Date,
          status: statuses[statusIndex]?.title ?? statuses[0]?.title ?? "",
          note: "",
          attendanceTableId: table.id,
          studentId: student.studentId,
          attendanceRowId: row.id,
          studentOnSubjectId: student.id,
          ...owner,
        };
        store.attendances.push(attendance);
      });
    }
  }

  return store;
}
