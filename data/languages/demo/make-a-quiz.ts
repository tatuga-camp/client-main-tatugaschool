import { Language } from "../../../interfaces";

// Strings of the "make-a-quiz" demo topic (demo/topics/make-a-quiz.ts).
export const makeAQuizLanguage = {
  topicTitle: (language: Language) =>
    language === "th" ? "สร้างแบบทดสอบ" : "Make a quiz",
  finishTitle: (language: Language) =>
    language === "th"
      ? "คุณสร้างแบบทดสอบและติดตามการสอบแล้ว"
      : "You made a quiz and watched the class take it",
  finishBody: (language: Language) =>
    language === "th"
      ? "สมัครบัญชีฟรีเพื่อใช้แบบทดสอบกับนักเรียนจริงของคุณ"
      : "Sign up for a free account to give quizzes to your real students.",

  stepCreateQuizTitle: (language: Language) =>
    language === "th" ? "สร้างแบบทดสอบ" : "Create a quiz",
  stepCreateQuizBody: (language: Language) =>
    language === "th"
      ? "กดสร้างชิ้นงาน เปิดรายการประเภทในฟอร์ม แล้วเลือก Quiz แบบทดสอบจะเปิดในหน้าแก้ไขของตัวเอง"
      : "Press Create Classwork, open the Type list in the form and choose Quiz. The quiz opens in its own editor.",

  stepAddQuestionTitle: (language: Language) =>
    language === "th" ? "เพิ่มคำถาม" : "Add a question",
  stepAddQuestionBody: (language: Language) =>
    language === "th"
      ? "กดเขียนคำถามเองแล้วเลือกประเภทคำถาม หรือกดปุ่มเพิ่มคำถามตัวอย่าง 3 ข้อด้านล่าง คำถามบันทึกให้อัตโนมัติ"
      : "Press Write a question and pick a type, or press Add 3 sample questions below. Questions save by themselves.",
  addSampleQuestions: (language: Language) =>
    language === "th" ? "เพิ่มคำถามตัวอย่าง 3 ข้อ" : "Add 3 sample questions",

  stepTimeLimitTitle: (language: Language) =>
    language === "th" ? "กำหนดเวลาทำแบบทดสอบ" : "Set a time limit",
  stepTimeLimitBody: (language: Language) =>
    language === "th"
      ? "เปิดแท็บตั้งค่า ใส่จำนวนนาทีในช่องจำกัดเวลา (เช่น 10) แล้วกดบันทึกการเปลี่ยนแปลงที่ด้านบน เปิดโหมดสอบด้วยหากต้องการดูการตรวจจับการออกจากหน้าจอ"
      : "Open Settings, type a number of minutes under Time limit (for example 10), then press Save Change at the top. Turn on Test mode as well to see how leaving the screen is tracked.",

  stepPublishTitle: (language: Language) =>
    language === "th" ? "เผยแพร่แบบทดสอบ" : "Publish the quiz",
  stepPublishBody: (language: Language) =>
    language === "th"
      ? "กดเผยแพร่ด้านบน นักเรียนตัวอย่างจะเริ่มทำในไม่กี่วินาที เมื่อมีนักเรียนเริ่มทำแล้ว คำถามจะถูกล็อกไม่ให้แก้ไข เหมือนในระบบจริง"
      : "Press Publish at the top. The sample students start within seconds. Once one of them has started, the questions are locked, as in the real app.",

  stepMonitorTitle: (language: Language) =>
    language === "th" ? "ติดตามการสอบ" : "Watch the monitor",
  stepMonitorBody: (language: Language) =>
    language === "th"
      ? "เปิดแท็บติดตามการสอบ นักเรียนจะเริ่ม ตอบ และส่งภายในประมาณหนึ่งนาที หน้านี้อัปเดตทุก 10 วินาที ขั้นนี้จะเสร็จเมื่อมีคนส่งคนแรก"
      : "Open Monitor. Over about a minute the students start, answer and hand in; the list updates every 10 seconds. This step ticks once the first one has handed in.",

  stepOpenStudentTitle: (language: Language) =>
    language === "th" ? "เปิดดูนักเรียนที่ส่งแล้ว" : "Open a student who has handed in",
  stepOpenStudentBody: (language: Language) =>
    language === "th"
      ? "กดนักเรียนที่มีสถานะส่งแล้ว เพื่อดูคำตอบแต่ละข้อและคะแนน (ถ้าเปิดโหมดสอบจะเห็นไทม์ไลน์ด้วย) คุณแก้คะแนนรายข้อหรือรีเซ็ตการทำแบบทดสอบได้"
      : "Press a student marked Submitted to see each answer and the score (and, in test mode, the timeline). You can change a score or reset the attempt.",
};
