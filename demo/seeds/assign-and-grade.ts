// Seed for topic "assign-and-grade": the prepared sample subject
// (seedReadySubject) plus one published homework that every student has been
// given and 3 of the 10 have handed in as typed text, waiting to be graded.
//
// Records are shaped as the server stores them: the assignment as POST
// /v1/assignments makes it (one StudentOnAssignment per enrolled student),
// a hand-in as the student app saves a typed note (a FileOnStudentAssignment
// with contentType TEXT and type "tiny-editor", then status SUBMITTED with
// completedAt).

import type {
  Assignment,
  FileOnStudentOnAssignment,
  Language,
  StudentOnAssignment,
} from "../../interfaces";
import { newDemoId } from "../ids";
import type { DemoStore } from "../store";
import { readySubjectOf, seedReadySubject } from "./readySubject";

const DAY = 24 * 60 * 60 * 1000;

/** Students (by number) who have handed in. */
const HANDED_IN_NUMBERS = ["2", "5", "8"];

const TEXT = {
  en: {
    title: "Homework 1",
    description:
      "<p>In your own words, explain how water moves through the water cycle. Name at least three stages.</p>",
    noteName: "My answer",
    answers: [
      "<p>The sun heats the sea and the water evaporates. High up it cools and condenses into clouds. When the drops get heavy they fall as rain, and rivers carry the water back to the sea.</p>",
      "<p>Evaporation: water turns into vapour. Condensation: the vapour forms clouds. Precipitation: rain or snow falls. Collection: water gathers in lakes and seas, and it starts again.</p>",
      "<p>Water goes up into the sky as vapour, makes clouds and comes back down as rain. Plants also give off water from their leaves.</p>",
    ],
  },
  th: {
    title: "การบ้านครั้งที่ 1",
    description:
      "<p>อธิบายวัฏจักรของน้ำด้วยคำพูดของตัวเอง โดยบอกอย่างน้อย 3 ขั้นตอน</p>",
    noteName: "คำตอบของฉัน",
    answers: [
      "<p>ดวงอาทิตย์ทำให้น้ำในทะเลร้อนและระเหยขึ้นไป เมื่อขึ้นไปสูงไอน้ำจะเย็นลงและควบแน่นเป็นเมฆ พอหยดน้ำหนักขึ้นก็ตกลงมาเป็นฝน แล้วแม่น้ำก็พาน้ำกลับไปสู่ทะเล</p>",
      "<p>การระเหย: น้ำกลายเป็นไอ การควบแน่น: ไอน้ำรวมตัวเป็นเมฆ หยาดน้ำฟ้า: ฝนหรือหิมะตกลงมา การรวมตัว: น้ำไหลไปรวมกันในทะเลสาบและทะเล แล้วเริ่มต้นใหม่</p>",
      "<p>น้ำลอยขึ้นไปบนฟ้าเป็นไอน้ำ กลายเป็นเมฆ แล้วตกลงมาเป็นฝน ต้นไม้ก็คายน้ำออกทางใบด้วย</p>",
    ],
  },
} satisfies Record<Language, Record<string, string | string[]>>;

// The API sends dates as ISO strings even though the interfaces say Date.
const iso = (time: number) => new Date(time).toISOString();

export function seedAssignAndGrade(language: "en" | "th"): DemoStore {
  const text = TEXT[language];
  const store = seedReadySubject("assign-and-grade", language);
  const { subject, studentOnSubjects } = readySubjectOf(store);
  const now = Date.now();

  const assigned = iso(now - 3 * DAY);
  const assignment: Assignment = {
    id: newDemoId(),
    createAt: assigned as unknown as Date,
    updateAt: assigned as unknown as Date,
    title: text.title,
    description: text.description,
    maxScore: 10,
    weight: null,
    beginDate: assigned,
    dueDate: iso(now + 4 * DAY),
    subjectId: subject.id,
    order: 1,
    schoolId: subject.schoolId,
    status: "Published",
    type: "Assignment",
    allowStudentViewScore: true,
    tags: [],
    rubricId: null,
  };
  store.assignments.push(assignment);

  let answer = 0;
  for (const enrolment of studentOnSubjects) {
    const handedIn = HANDED_IN_NUMBERS.includes(enrolment.number);
    const handedInAt = iso(now - (1 + answer) * 3 * 60 * 60 * 1000);
    const row: StudentOnAssignment = {
      id: newDemoId(),
      createAt: assigned as unknown as Date,
      updateAt: (handedIn ? handedInAt : assigned) as unknown as Date,
      title: enrolment.title,
      firstName: enrolment.firstName,
      lastName: enrolment.lastName,
      photo: enrolment.photo,
      blurHash: enrolment.blurHash,
      number: enrolment.number,
      // Not graded yet: the server keeps null, and the grading screen shows
      // "not graded" for null only.
      score: null as unknown as number,
      body: null as unknown as string,
      isAssigned: true,
      status: handedIn ? "SUBMITTED" : "PENDDING",
      ...(handedIn ? { completedAt: handedInAt } : {}),
      studentId: enrolment.studentId,
      assignmentId: assignment.id,
      studentOnSubjectId: enrolment.id,
      schoolId: enrolment.schoolId,
      subjectId: enrolment.subjectId,
    };
    store.studentOnAssignments.push(row);

    if (handedIn) {
      const note: FileOnStudentOnAssignment = {
        id: newDemoId(),
        createAt: handedInAt as unknown as Date,
        updateAt: handedInAt as unknown as Date,
        type: "tiny-editor",
        body: text.answers[answer % text.answers.length],
        contentType: "TEXT",
        assignmentId: assignment.id,
        name: text.noteName,
        size: 0,
        subjectId: enrolment.subjectId,
        schoolId: enrolment.schoolId,
        studentOnAssignmentId: row.id,
      };
      store.fileOnStudentOnAssignments.push(note);
      answer += 1;
    }
  }
  return store;
}
