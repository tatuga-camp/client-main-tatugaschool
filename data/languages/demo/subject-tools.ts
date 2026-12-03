import { Language } from "../../../interfaces";

// Strings of the "subject-tools" demo topic (demo/topics/subject-tools.ts).
export const subjectToolsLanguage = {
  topicTitle: (language: Language) =>
    language === "th" ? "เครื่องมือในรายวิชา" : "Subject tools",
  finishTitle: (language: Language) =>
    language === "th"
      ? "คุณลองใช้เครื่องมือในรายวิชาแล้ว"
      : "You tried the subject tools",
  finishBody: (language: Language) =>
    language === "th"
      ? "สมัครบัญชีฟรีเพื่อใช้งานแบบนี้กับห้องเรียนจริงของคุณ"
      : "Sign up for a free account to do this with your real classes.",

  stepPickersTitle: (language: Language) =>
    language === "th" ? "เปิดเมนูสุ่มชื่อ" : "Open the Pickers menu",
  stepPickersBody: (language: Language) =>
    language === "th"
      ? "กดเมนูสุ่มชื่อที่แถบด้านล่าง เพื่อดูเครื่องมือสุ่มเลือกนักเรียน ถ้ามีเครื่องมืออื่นเปิดอยู่ ให้ปิดก่อน"
      : "Open the Pickers menu in the bottom bar to see the ways to pick a student. If another tool is open, close it first.",

  stepWheelTitle: (language: Language) =>
    language === "th" ? "เปิดวงล้อสุ่มชื่อ" : "Open the wheel",
  stepWheelBody: (language: Language) =>
    language === "th"
      ? "เลือกวงล้อสุ่มชื่อจากเมนูสุ่มชื่อ"
      : "Choose the wheel from the Pickers menu.",

  stepPickTitle: (language: Language) =>
    language === "th" ? "สุ่มเลือกนักเรียนหนึ่งคน" : "Pick a student",
  stepPickBody: (language: Language) =>
    language === "th"
      ? "กดปุ่มหมุน แล้ววงล้อจะเลือกนักเรียนหนึ่งคนให้ หากปิดวงล้อไปแล้ว ให้เปิดอีกครั้งจากเมนูสุ่มชื่อ"
      : "Press Spin and the wheel picks one student for you. If you closed the wheel, open it again from the Pickers menu.",

  stepToolsTitle: (language: Language) =>
    language === "th" ? "เปิดเมนูเครื่องมือ" : "Open the Tools menu",
  stepToolsBody: (language: Language) =>
    language === "th"
      ? "ปิดวงล้อด้วยปุ่มกากบาท แล้วกดเมนูเครื่องมือที่แถบด้านล่าง"
      : "Close the wheel with the cross, then open the Tools menu in the bottom bar.",

  stepBingoTitle: (language: Language) =>
    language === "th" ? "เปิดเครื่องมือสร้างบิงโก" : "Open the Bingo generator",
  stepBingoBody: (language: Language) =>
    language === "th"
      ? "เลือกบิงโกจากเมนูเครื่องมือ เพื่อสร้างการ์ดบิงโกให้นักเรียนทุกคน"
      : "Choose Bingo from the menu to make a bingo card for every student.",

  stepStopwatchTitle: (language: Language) =>
    language === "th" ? "เปิดนาฬิกาจับเวลา" : "Open the stopwatch",
  stepStopwatchBody: (language: Language) =>
    language === "th"
      ? "ปิดบิงโก เปิดเมนูเครื่องมืออีกครั้ง แล้วเลือกนาฬิกาจับเวลา"
      : "Close Bingo, open the Tools menu again and choose the stopwatch.",
};
