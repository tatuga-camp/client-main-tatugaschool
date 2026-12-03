import { Language } from "../../../interfaces";

// Strings of the "take-attendance" demo topic (demo/topics/take-attendance.ts).
// Menu names follow the app: sidebar "Attendance" / "ข้อมูลเช็คชื่อ", footer
// group and item "Attendance" / "เช็คชื่อ", checker button "Save attendance" /
// "บันทึกการเช็คชื่อ", record popup "Save" / "บันทึก".
export const takeAttendanceLanguage = {
  topicTitle: (language: Language) =>
    language === "th" ? "เช็กชื่อนักเรียน" : "Take attendance",
  finishTitle: (language: Language) =>
    language === "th" ? "คุณเช็กชื่อนักเรียนเสร็จแล้ว" : "You took attendance",
  finishBody: (language: Language) =>
    language === "th"
      ? "สมัครบัญชีฟรีเพื่อใช้งานแบบนี้กับห้องเรียนจริงของคุณ"
      : "Sign up for a free account to do this with your real classes.",

  stepOpenAttendanceTitle: (language: Language) =>
    language === "th" ? "เปิดข้อมูลเช็คชื่อ" : "Open Attendance",
  stepOpenAttendanceBody: (language: Language) =>
    language === "th"
      ? "เลือก \"ข้อมูลเช็คชื่อ\" ในเมนูของวิชา เพื่อดูตารางเช็คชื่อที่มีหนึ่งคอลัมน์ต่อหนึ่งคาบเรียน"
      : "Choose Attendance in the subject menu to see the attendance table, with one column per class.",

  stepOpenCheckerTitle: (language: Language) =>
    language === "th" ? "เปิดหน้าเช็คชื่อ" : "Open the attendance checker",
  stepOpenCheckerBody: (language: Language) =>
    language === "th"
      ? "แตะ \"เช็คชื่อ\" ที่แถบด้านล่างแล้วเลือก \"เช็คชื่อ\" อีกครั้ง ในหน้าเช็คชื่อ ให้เลือกมาสายหรือขาดเรียนอย่างน้อยหนึ่งคนก่อนกดบันทึก ส่วน \"เช็คชื่อด้วย QR Code\" ให้นักเรียนสแกนเช็คชื่อเองด้วยมือถือ ซึ่งใช้ในโหมดสาธิตไม่ได้"
      : "Tap Attendance in the bar at the bottom and choose Attendance again. In the checker, mark at least one student Late or Absent before you save. The QR code option next to it lets students check themselves in with their phones, which the demo can't do.",

  // Also the caption by the ring while the phone's checker covers the bar
  // (components/demo/GuideRing.tsx): it must say what to do before saving.
  stepTakeAttendanceTitle: (language: Language) =>
    language === "th"
      ? "ให้มีคนมาสายหรือขาดเรียน แล้วบันทึก"
      : "Mark someone Late or Absent, then save",
  stepTakeAttendanceBody: (language: Language) =>
    language === "th"
      ? "ตั้งเวลาเรียนเป็นวันนี้ เลือกสถานะให้นักเรียน โดยให้อย่างน้อยหนึ่งคนมาสายหรือขาดเรียน แล้วกด \"บันทึกการเช็คชื่อ\""
      : "Set the class time to today, mark the students with at least one of them Late or Absent, then press Save attendance.",

  stepSeeColumnTitle: (language: Language) =>
    language === "th" ? "ดูคอลัมน์ของคาบนี้" : "Find the new column",
  stepSeeColumnBody: (language: Language) =>
    language === "th"
      ? "ในหน้าข้อมูลเช็คชื่อ คาบที่เพิ่งบันทึกจะเป็นคอลัมน์ล่าสุดทางขวาของตาราง"
      : "In Attendance, the class you just saved is the newest column, on the right of the table.",

  stepChangeStatusTitle: (language: Language) =>
    language === "th" ? "แก้สถานะของนักเรียน" : "Change a student's status",
  stepChangeStatusBody: (language: Language) =>
    language === "th"
      ? "แตะช่องของนักเรียนในคอลัมน์นั้น เลือกสถานะอื่น แล้วกด \"บันทึก\""
      : "Tap a student's cell in that column, pick another status and press Save.",
};
