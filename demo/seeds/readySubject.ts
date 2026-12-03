// The "prepared sample" topics 2-7 open with: the demo school of topic 1 with
// one classroom, its 10 sample students, and one subject made the way the
// fake server makes one (both rosters plus the server's default point items,
// attendance tables and grade ranges). Each topic's seed starts from this and
// adds its own records.

import type {
  Classroom,
  Language,
  Student,
  StudentOnSubject,
  Subject,
} from "../../interfaces";
import type { MenuSubject } from "../../data/list";
import { newDemoId } from "../ids";
import type { DemoTopicId } from "../mode";
import { createDemoSubject } from "../server/handlers/subject";
import { timestamp } from "../server/responses";
import type { DemoAttendanceTable, DemoStore } from "../store";
import { sampleStudents, seedFirstSubject } from "./firstSubject";

const TEXT = {
  en: {
    classroomTitle: "Room 1",
    subjectTitle: "Science",
    subjectDescription: "A sample subject for trying Tatuga School.",
  },
  th: {
    classroomTitle: "ห้อง 1",
    subjectTitle: "วิทยาศาสตร์",
    subjectDescription: "วิชาตัวอย่างสำหรับทดลองใช้ Tatuga School",
  },
} satisfies Record<Language, Record<string, string>>;

// The create-classroom form keeps the Thai level name whatever the language
// (components/common/InputClassLevel.tsx). A secondary class gets only the
// default attendance table, not the primary-school tracking tables.
const CLASSROOM_LEVEL = "มัธยมศึกษาปีที่ 1/1";

/** The year the app's create-subject form starts on, so the school's subject list shows it. */
export function defaultEducationYear(date: Date = new Date()): string {
  return `1/${date.getFullYear()}`;
}

/**
 * A store for `topic` holding the demo school, one classroom, 10 students and
 * one subject (with its student and teacher rosters and default records).
 * Everything else is empty.
 */
export function seedReadySubject(
  topic: DemoTopicId,
  language: "en" | "th",
): DemoStore {
  const text = TEXT[language];
  const store: DemoStore = { ...seedFirstSubject(language), topic };
  const now = timestamp();

  // As POST /v1/classes makes it (demo/server/handlers/classroom.ts).
  const classroom: Classroom = {
    id: newDemoId(),
    createAt: now,
    updateAt: now,
    title: text.classroomTitle,
    level: CLASSROOM_LEVEL,
    description: "",
    isAchieved: false,
    order: 1,
    userId: store.user.id,
    schoolId: store.school.id,
  };
  store.classrooms.push(classroom);
  store.students.push(
    ...sampleStudents(language, classroom.id, store.school.id),
  );
  const subject = createDemoSubject(store, classroom, {
    title: text.subjectTitle,
    educationYear: defaultEducationYear(),
    description: text.subjectDescription,
  });
  if (language === "en") {
    for (const table of store.attendanceTables) {
      if (table.subjectId === subject.id) englishAttendanceTable(table, subject.title);
    }
  }
  return store;
}

/** Thai default status titles -> the server's English default set. */
const ENGLISH_STATUS: Record<string, string> = {
  มาเรียน: "Present",
  มาสาย: "Late",
  ลาป่วย: "Sick",
  ขาดเรียน: "Absent",
  วันหยุด: "Holiday",
};

/**
 * The demo school is in Thailand, so the server gives a subject the Thai
 * attendance table ("ตารางเข้าเรียน"). For an English visitor every prepared
 * sample turns it into the server's English default table (Present, Late,
 * Sick, Absent, Holiday), so statuses read in the visitor's language in every
 * topic. Point items stay the Thai set, as the specs describe.
 */
function englishAttendanceTable(table: DemoAttendanceTable, subjectTitle: string): void {
  table.title = "Default";
  table.description = "Attendance table for " + subjectTitle;
  for (const status of table.statusLists) {
    status.title = ENGLISH_STATUS[status.title] ?? status.title;
  }
}

export type ReadySubject = {
  classroom: Classroom;
  subject: Subject;
  /** The classroom's students, by number. */
  students: Student[];
  /** The subject's roster, by number. */
  studentOnSubjects: StudentOnSubject[];
};

/**
 * The prepared classroom and subject of a store made by seedReadySubject
 * (the first of each). Throws when the store has no subject: call it on a
 * seed, not on a store the visitor may have emptied.
 */
export function readySubjectOf(store: DemoStore): ReadySubject {
  const subject = store.subjects[0];
  const classroom = store.classrooms.find((c) => c.id === subject?.classId);
  if (!subject || !classroom) {
    throw new Error("readySubjectOf: the store has no prepared subject");
  }
  const byNumber = (a: { number: string }, b: { number: string }) =>
    Number(a.number) - Number(b.number);
  return {
    classroom,
    subject,
    students: store.students
      .filter((student) => student.classId === classroom.id)
      .sort(byNumber),
    studentOnSubjects: store.studentOnSubjects
      .filter((row) => row.subjectId === subject.id)
      .sort(byNumber),
  };
}

/**
 * The subject page of the store's first subject, or its school page when the
 * visitor has deleted it. `menu` opens that tab; without it the Students tab.
 */
export function readySubjectUrl(store: DemoStore, menu?: MenuSubject): string {
  const subject = store.subjects[0];
  if (!subject) return `/school/${store.school.id}`;
  const query = menu ? `?menu=${encodeURIComponent(menu)}` : "";
  return `/subject/${subject.id}${query}`;
}
