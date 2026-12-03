import { Language } from "../../interfaces";

export const demoLanguageData = {
  unavailable: (language: Language) => {
    switch (language) {
      case "th":
        return "ใช้ในโหมดทดลองไม่ได้";
      default:
        return "Not available in the demo";
    }
  },
  unavailableBody: (language: Language) => {
    switch (language) {
      case "th":
        return "ส่วนนี้ใช้ได้เมื่อสมัครบัญชีจริงแล้ว ในโหมดทดลองจะไม่มีการส่งข้อมูลออกไปไหน";
      default:
        return "This works once you have a real account. Nothing in the demo is sent anywhere.";
    }
  },
  opening: (language: Language) => {
    switch (language) {
      case "th":
        return "กำลังเปิดโหมดทดลอง…";
      default:
        return "Opening the demo…";
    }
  },

  // Topic 1, "Your first subject": title and steps.
  topicFirstSubject: (language: Language) =>
    language === "th" ? "สร้างวิชาแรกของคุณ" : "Your first subject",
  stepOpenClassesTitle: (language: Language) =>
    language === "th" ? "เปิดเมนูชั้นเรียนรวม" : "Open the Classes menu",
  stepOpenClassesBody: (language: Language) =>
    language === "th"
      ? "กดเมนู “ชั้นเรียนรวม” (บนมือถือกด ☰ ก่อน) เพื่อดูห้องเรียนทั้งหมดของโรงเรียน"
      : "Press Classes in the menu (on a phone, press ☰ first) to see your school's classrooms.",
  stepCreateClassroomTitle: (language: Language) =>
    language === "th" ? "สร้างห้องเรียน" : "Create a classroom",
  stepCreateClassroomBody: (language: Language) =>
    language === "th"
      ? "กด “สร้างห้องเรียน” แล้วใส่ชื่อห้องกับระดับชั้น"
      : "Press Create classroom, then give it a name and a level.",
  stepAddStudentsTitle: (language: Language) =>
    language === "th" ? "เพิ่มนักเรียน" : "Add students",
  stepAddStudentsBody: (language: Language) =>
    language === "th"
      ? "เปิดห้องเรียน แล้วกด “เพิ่มนักเรียน” หรือกดปุ่มเพิ่มนักเรียนตัวอย่างด้านล่าง"
      : "Open the classroom and press Add student, or use the sample students button below.",
  stepCreateSubjectTitle: (language: Language) =>
    language === "th" ? "สร้างวิชา" : "Create the subject",
  stepCreateSubjectBody: (language: Language) =>
    language === "th"
      ? "ปิดหน้าต่างเพิ่มนักเรียนถ้ายังเปิดอยู่ แล้วในแท็บ “วิชาเรียน” ของห้องเรียน กด “สร้างรายวิชา” ใส่ชื่อวิชา ปีการศึกษา และห้องเรียน"
      : "Close the Add student form if it is still open. Then on the classroom's Subjects tab press Create Subject and fill in the name, year and classroom.",
  stepOpenSubjectTitle: (language: Language) =>
    language === "th" ? "เปิดวิชา" : "Open the subject",
  stepOpenSubjectBody: (language: Language) =>
    language === "th"
      ? "กดการ์ดวิชาเพื่อเข้าไปในวิชาที่คุณเพิ่งสร้าง"
      : "Press the subject card to step into the subject you just made.",

  // Guide panel, phone bar and finish card.
  progress: (language: Language, done: number, total: number) =>
    language === "th" ? `${done} จาก ${total}` : `${done} of ${total}`,
  stepsHeading: (language: Language) =>
    language === "th" ? "ขั้นตอน" : "Steps",
  stepDone: (language: Language) => (language === "th" ? "เสร็จแล้ว" : "Done"),
  stepCurrent: (language: Language) =>
    language === "th" ? "ขั้นตอนปัจจุบัน" : "Current step",
  addSampleStudents: (language: Language) =>
    language === "th" ? "เพิ่มนักเรียนตัวอย่าง 10 คน" : "Add 10 sample students",
  notice: (language: Language) =>
    language === "th"
      ? "โหมดสาธิต — ข้อมูลในหน้านี้ไม่ถูกบันทึกลงบัญชีจริง และเก็บไว้ในเบราว์เซอร์นี้เท่านั้น"
      : "Demo — nothing here is saved to a real account. It is kept in this browser only.",
  noticeNotKept: (language: Language) =>
    language === "th"
      ? "เบราว์เซอร์นี้ไม่สามารถเก็บความคืบหน้าได้"
      : "This browser can't keep your progress.",
  startOver: (language: Language) =>
    language === "th" ? "เริ่มใหม่" : "Start over",
  exit: (language: Language) => (language === "th" ? "ออก" : "Exit"),
  signUp: (language: Language) =>
    language === "th" ? "สมัครสมาชิก" : "Sign up",
  demoBadge: (language: Language) => (language === "th" ? "สาธิต" : "Demo"),
  showSteps: (language: Language) =>
    language === "th" ? "ดูขั้นตอนทั้งหมด" : "Show all steps",
  close: (language: Language) => (language === "th" ? "ปิด" : "Close"),
  allDone: (language: Language) =>
    language === "th" ? "ครบทุกขั้นตอนแล้ว" : "All steps done",
  finishTitle: (language: Language) =>
    language === "th" ? "คุณสร้างวิชาแรกเสร็จแล้ว" : "You made your first subject",
  finishBody: (language: Language) =>
    language === "th"
      ? "สมัครบัญชีฟรีเพื่อสร้างห้องเรียนและวิชาจริงให้นักเรียนของคุณ"
      : "Sign up for a free account to set up real classrooms and subjects for your students.",
  backToHowTo: (language: Language) =>
    language === "th" ? "กลับไปหน้าวิธีใช้งาน" : "Back to how-to",
  keepExploring: (language: Language) =>
    language === "th" ? "สำรวจต่อ" : "Keep exploring",
  nextTopic: (language: Language, title: string) =>
    language === "th" ? `หัวข้อถัดไป: ${title}` : `Next: ${title}`,
};
