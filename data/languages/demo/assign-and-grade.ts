import { Language } from "../../../interfaces";

// Strings of the "assign-and-grade" demo topic (demo/topics/assign-and-grade.ts).
// The sample homework and the students' answers are in its seed
// (demo/seeds/assign-and-grade.ts). Button names in the steps quote the
// app's own labels (data/languages/sidebar.ts, subject.ts, classwork.ts).
export const assignAndGradeLanguage = {
  topicTitle: (language: Language) =>
    language === "th" ? "สั่งงานและตรวจงาน" : "Assign and grade work",
  finishTitle: (language: Language) =>
    language === "th" ? "คุณสั่งงานและตรวจงานเสร็จแล้ว" : "You assigned and graded work",
  finishBody: (language: Language) =>
    language === "th"
      ? "สมัครบัญชีฟรีเพื่อใช้งานแบบนี้กับห้องเรียนจริงของคุณ"
      : "Sign up for a free account to do this with your real classes.",

  stepOpenClassworkTitle: (language: Language) =>
    language === "th" ? "เปิดเมนูมอบหมายงาน" : "Open Classwork",
  stepOpenClassworkBody: (language: Language) =>
    language === "th"
      ? "งานทั้งหมดของวิชาอยู่ในเมนูมอบหมายงาน ซึ่งมีการบ้านครั้งที่ 1 รอคุณตรวจอยู่แล้ว"
      : "All of the subject's work lives under Classwork, where Homework 1 is already waiting for you.",

  stepCreateAssignmentTitle: (language: Language) =>
    language === "th" ? "สร้างงานใหม่และเผยแพร่" : "Create and publish an assignment",
  stepCreateAssignmentBody: (language: Language) =>
    language === "th"
      ? "กดสร้างชิ้นงาน ใส่ชื่องาน มอบหมายเมื่อ วันกำหนดส่ง และคะแนนเต็ม แล้วกดเผยแพร่ (การแนบไฟล์และ AI ใช้ไม่ได้ในเดโมนี้)"
      : "Press Create Classwork, fill in a title, Assign At, a Deadline and a Max Score, then press Publish (file attachments and AI are not in this demo).",

  stepAssignStudentsTitle: (language: Language) =>
    language === "th" ? "มอบหมายงานให้นักเรียน" : "Assign it to students",
  stepAssignStudentsBody: (language: Language) =>
    language === "th"
      ? "ในแท็บการมอบหมาย ติ๊ก Assign All หรือเลือกนักเรียนทีละคนที่จะได้รับงานนี้"
      : "In the Assign Student tab, tick Assign All or pick the students who should get this work.",

  stepOpenStudentWorkTitle: (language: Language) =>
    language === "th" ? "เปิดงานผู้เรียนของการบ้านครั้งที่ 1" : "Open Homework 1's student work",
  stepOpenStudentWorkBody: (language: Language) =>
    language === "th"
      ? "กลับไปที่เมนูมอบหมายงาน เปิดการบ้านครั้งที่ 1 แล้วไปที่แท็บงานผู้เรียน มีนักเรียน 3 คนส่งงานแล้ว"
      : "Back in Classwork, open Homework 1 and go to Student Work: 3 students have handed theirs in.",

  stepOpenHandedInWorkTitle: (language: Language) =>
    language === "th" ? "เปิดดูงานที่ส่งมา" : "Open a handed-in work",
  stepOpenHandedInWorkBody: (language: Language) =>
    language === "th"
      ? "กดดูชิ้นงานของนักเรียนที่ส่งงานแล้ว เพื่ออ่านคำตอบที่เขาพิมพ์ส่งมา"
      : "Press View Work on a student who has handed in, to read the answer they typed.",

  stepGradeWorkTitle: (language: Language) =>
    language === "th" ? "ให้คะแนนและตรวจงาน" : "Score it and mark it reviewed",
  stepGradeWorkBody: (language: Language) =>
    language === "th"
      ? "พิมพ์คะแนนในช่องคะแนน แล้วกดตรวจงาน สถานะของนักเรียนจะเปลี่ยนเป็นตรวจแล้ว หากยังไม่ได้เปิดงาน ให้กดดูชิ้นงานของนักเรียนที่ส่งงานแล้ว"
      : "Type a score in the score box and press Review Work: the student's status changes to Reviewed. If the work is not open, press View Work on a student who has handed in.",
};
