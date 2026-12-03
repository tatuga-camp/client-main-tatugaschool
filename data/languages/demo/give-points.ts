import { Language } from "../../../interfaces";

// Strings of the "give-points" demo topic (demo/topics/give-points.ts).
export const givePointsLanguage = {
  topicTitle: (language: Language) =>
    language === "th" ? "ให้คะแนนในห้องเรียน" : "Give points in class",
  finishTitle: (language: Language) =>
    language === "th" ? "คุณให้คะแนนในห้องเรียนเสร็จแล้ว" : "You gave points in class",
  finishBody: (language: Language) =>
    language === "th"
      ? "สมัครบัญชีฟรีเพื่อใช้งานแบบนี้กับห้องเรียนจริงของคุณ"
      : "Sign up for a free account to do this with your real classes.",

  stepOpenStudentTitle: (language: Language) =>
    language === "th" ? "แตะที่นักเรียน" : "Tap a student",
  stepOpenStudentBody: (language: Language) =>
    language === "th"
      ? "แตะการ์ดนักเรียนคนใดก็ได้เพื่อเปิดหน้าต่างให้คะแนน"
      : "Tap any student card to open their points window.",

  stepGiveOneTitle: (language: Language) =>
    language === "th" ? "ให้คะแนนนักเรียนหนึ่งคน" : "Give one student a point",
  stepGiveOneBody: (language: Language) =>
    language === "th"
      ? "เลือกทักษะ เช่น มีวินัย แล้วกดปุ่มสีน้ำเงิน (ให้ +1 คะแนน) หากปิดหน้าต่างไปแล้ว ให้แตะการ์ดนักเรียนอีกครั้ง"
      : "Choose any skill in the list (the sample school's skills have Thai names; any one works), then press the blue Give button (for example Give +1). If you closed the window, tap a student card again.",

  stepSelectSeveralTitle: (language: Language) =>
    language === "th" ? "เลือกนักเรียนหลายคน" : "Select several students",
  stepSelectSeveralBody: (language: Language) =>
    language === "th"
      ? "กดปุ่มเลือกหลายคน แล้วแตะการ์ดนักเรียน หรือกดเลือกทั้งหมดเพื่อเลือกทั้งห้อง"
      : "Press Select several, then tap cards, or press Select all for the whole class.",

  stepGiveSeveralTitle: (language: Language) =>
    language === "th" ? "ให้คะแนนพร้อมกันหลายคน" : "Give points to several at once",
  stepGiveSeveralBody: (language: Language) =>
    language === "th"
      ? "เลือกอย่างน้อย 3 คน กดให้คะแนน เลือกทักษะ แล้วกดปุ่มสีน้ำเงิน คะแนนรวมบนการ์ดจะเพิ่มขึ้น หากออกจากโหมดเลือกไปแล้ว ให้กดเลือกหลายคนอีกครั้ง"
      : "With 3 or more selected press Give points, pick a skill and give it. The totals on the cards go up. If you left select mode, press Select several again.",
};
