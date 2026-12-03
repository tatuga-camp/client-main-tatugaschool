import { Language } from "../../../interfaces";

// Strings of the "grades-and-reports" demo topic (demo/topics/grades-and-reports.ts)
// and of its sample data (demo/seeds/grades-and-reports.ts).
export const gradesAndReportsLanguage = {
  topicTitle: (language: Language) =>
    language === "th" ? "เกรดและรายงานผล" : "Grades and reports",
  finishTitle: (language: Language) =>
    language === "th" ? "คุณดูเกรดและรายงานผลแล้ว" : "You checked grades and reports",
  finishBody: (language: Language) =>
    language === "th"
      ? "สมัครบัญชีฟรีเพื่อใช้งานแบบนี้กับห้องเรียนจริงของคุณ"
      : "Sign up for a free account to do this with your real classes.",

  stepOpenGradeTitle: (language: Language) =>
    language === "th" ? "เปิดเมนูคะแนนรวม" : "Open the Grade menu",
  stepOpenGradeBody: (language: Language) =>
    language === "th"
      ? "ตารางเกรดรวมคะแนนงาน 3 ชิ้นและแต้มพิเศษของนักเรียนทุกคน พร้อมคิดเกรดให้อัตโนมัติ"
      : "The grade table adds up three assignments and the bonus points of every student, and works out each grade for you.",

  stepOpenSettingTitle: (language: Language) =>
    language === "th" ? "เปิดตั้งค่าเกรด" : "Open the grade settings",
  stepOpenSettingBody: (language: Language) =>
    language === "th"
      ? "กดปุ่ม \"ตั้งค่าคำนวนเกรด\" ด้านบนตาราง เพื่อดูช่วงคะแนนของแต่ละเกรด"
      : "Press Grade Setting above the table to see the score range of each grade.",

  stepChangeRangesTitle: (language: Language) =>
    language === "th" ? "เปลี่ยนเกณฑ์เกรด" : "Change the grade ranges",
  stepChangeRangesBody: (language: Language) =>
    language === "th"
      ? "ลองเปลี่ยน Min ของเกรด 4 เป็น 85 และ Max ของเกรด 3.5 เป็น 84 แล้วกด Update ดูเกรดในตารางเปลี่ยนตาม"
      : "Try setting Min of grade 4 to 85 and Max of grade 3.5 to 84, press Update, and watch the grades in the table change.",

  stepOpenReportTitle: (language: Language) =>
    language === "th" ? "เปิดรายงานผลนักเรียน" : "Open a student report",
  stepOpenReportBody: (language: Language) =>
    language === "th"
      ? "ชี้ที่แถวของนักเรียนแล้วกดไอคอนรายงานที่ปรากฏขึ้น (บนมือถือกดที่ชื่อ) เพื่อเปิดรายงานผลรายวิชาที่ดาวน์โหลดเป็น PDF ได้"
      : "Point at a student's row and press the report icon that appears (on a phone, press their name) to open their subject report, ready to download as a PDF.",

  // Sample data (demo/seeds/grades-and-reports.ts).
  assignmentWorksheet: (language: Language) =>
    language === "th" ? "ใบงานที่ 1: ส่วนประกอบของพืช" : "Worksheet 1: Parts of a plant",
  assignmentQuiz: (language: Language) =>
    language === "th" ? "แบบทดสอบย่อย: เซลล์" : "Quiz: Cells",
  assignmentProject: (language: Language) =>
    language === "th" ? "โครงงาน: การงอกของเมล็ด" : "Project: Growing seeds",
  assignmentDescription: (language: Language) =>
    language === "th"
      ? "งานตัวอย่างที่ตรวจให้คะแนนแล้ว"
      : "A sample assignment that has already been marked.",
};
