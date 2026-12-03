// Seed for topic "take-attendance": the prepared sample subject
// (seedReadySubject) with three earlier classes already checked in its
// attendance table, so the visitor's own check-in shows up as a new column.
//
// The table is in the visitor's language: seedReadySubject gives an English
// visitor the server's English default table (Present, Late, Sick, Absent,
// Holiday) and a Thai visitor "ตารางเข้าเรียน".

import type { Attendance, AttendanceRow } from "../../interfaces";
import { newDemoId } from "../ids";
import type { DemoStore } from "../store";
import { readySubjectOf, seedReadySubject } from "./readySubject";

/**
 * The earlier classes, oldest first: student number -> status index in the
 * table's status list (0 Present, 1 Late, 2 Sick, 3 Absent). Everyone else
 * was present.
 */
const PAST_CLASSES: Record<number, number>[] = [
  { 4: 1 },
  { 2: 1, 7: 3 },
  { 9: 2 },
];

/** The last `count` weekdays before `today`, oldest first. */
function previousWeekdays(today: Date, count: number): Date[] {
  const days: Date[] = [];
  const day = new Date(today);
  while (days.length < count) {
    day.setDate(day.getDate() - 1);
    const weekday = day.getDay();
    if (weekday !== 0 && weekday !== 6) days.unshift(new Date(day));
  }
  return days;
}

function at(day: Date, hours: number, minutes: number): string {
  const date = new Date(day);
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
}

export function seedTakeAttendance(language: "en" | "th"): DemoStore {
  const store = seedReadySubject("take-attendance", language);
  const { subject, studentOnSubjects } = readySubjectOf(store);
  const table = store.attendanceTables.find(
    (candidate) => candidate.subjectId === subject.id,
  );
  if (!table) return store;

  const statuses = table.statusLists.map((status) => status.title);
  for (const [index, day] of previousWeekdays(new Date(), 3).entries()) {
    const startDate = at(day, 8, 30);
    const endDate = at(day, 9, 30);
    // Checked in at the end of class and saved a minute later, the way the
    // checker does it: the row and its blank records first, then the statuses.
    const savedAt = at(day, 9, 31);
    const row: AttendanceRow = {
      id: newDemoId(),
      createAt: endDate,
      updateAt: endDate,
      startDate,
      endDate,
      note: "",
      attendanceTableId: table.id,
      subjectId: subject.id,
      schoolId: subject.schoolId,
      type: "NORMAL",
    };
    store.attendanceRows.push(row);
    for (const studentOnSubject of studentOnSubjects) {
      const statusIndex = PAST_CLASSES[index][Number(studentOnSubject.number)] ?? 0;
      const attendance: Attendance = {
        id: newDemoId(),
        createAt: endDate as unknown as Date,
        updateAt: savedAt as unknown as Date,
        startDate: startDate as unknown as Date,
        endDate: endDate as unknown as Date,
        status: statuses[statusIndex] ?? statuses[0],
        note: "",
        attendanceTableId: table.id,
        studentId: studentOnSubject.studentId,
        attendanceRowId: row.id,
        studentOnSubjectId: studentOnSubject.id,
        schoolId: subject.schoolId,
        subjectId: subject.id,
      };
      store.attendances.push(attendance);
    }
  }
  return store;
}
