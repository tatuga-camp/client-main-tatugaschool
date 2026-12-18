// data/languages/quiz.ts
import {
  Language,
  QuizIntegrityEventType,
  QuizMonitorStatus,
  QuizRiskPattern,
} from "../../interfaces";

const t = (en: string, th: string) => (language: Language) =>
  language === "th" ? th : en;

/** EN/TH copy for each QuizGenerationJob.error code. */
const generationErrorCopy = {
  SOURCE_UNREADABLE: t(
    "We couldn't read the source. Check that the file opens, the video is public, or the page is reachable.",
    "อ่านต้นฉบับไม่ได้ ตรวจสอบว่าไฟล์เปิดได้ วิดีโอเป็นสาธารณะ หรือหน้าเว็บเข้าถึงได้",
  ),
  SOURCE_TOO_LARGE: t(
    "The source is too long for the AI to read. Try a shorter file, video or page.",
    "ต้นฉบับยาวเกินกว่าที่ AI จะอ่านได้ ลองใช้ไฟล์ วิดีโอ หรือหน้าเว็บที่สั้นกว่านี้",
  ),
  NO_QUESTIONS: t(
    "The AI couldn't write usable questions from this source. Try a different source or fewer question types.",
    "AI เขียนคำถามที่ใช้ได้จากต้นฉบับนี้ไม่ได้ ลองเปลี่ยนต้นฉบับหรือลดประเภทคำถาม",
  ),
  AI_FAILED: t(
    "The AI service returned an error. Please try again in a moment.",
    "บริการ AI ขัดข้อง กรุณาลองใหม่อีกครั้งในอีกสักครู่",
  ),
  TIMEOUT: t(
    "Generation took too long and was stopped. Try again, or use a shorter source.",
    "การสร้างใช้เวลานานเกินไปจึงถูกหยุด ลองอีกครั้งหรือใช้ต้นฉบับที่สั้นกว่านี้",
  ),
  ASSIGNMENT_GONE: t(
    "This quiz was deleted or changed before generation finished.",
    "แบบทดสอบนี้ถูกลบหรือเปลี่ยนแปลงก่อนที่การสร้างจะเสร็จ",
  ),
  INTERNAL: t(
    "Something went wrong on our side. Please try again.",
    "เกิดข้อผิดพลาดในระบบ กรุณาลองอีกครั้ง",
  ),
};

/** EN/TH alert copy for the 400 WEBSITE_* codes returned when a link is not public. */
const websiteSourceErrorCopy = {
  WEBSITE_LOGIN_REQUIRED: {
    title: t("This page needs sign-in", "หน้านี้ต้องเข้าสู่ระบบก่อน"),
    text: t(
      "The AI can only open links that anyone can see without an account. Use a public page, or download the material and upload it as a PDF.",
      "AI เปิดได้เฉพาะลิงก์ที่ทุกคนดูได้โดยไม่ต้องมีบัญชี ใช้หน้าที่เป็นสาธารณะ หรือดาวน์โหลดเนื้อหาแล้วอัปโหลดเป็นไฟล์ PDF",
    ),
  },
  WEBSITE_NO_READABLE_CONTENT: {
    title: t("No readable content on this page", "ไม่พบเนื้อหาที่อ่านได้ในหน้านี้"),
    text: t(
      "Without signing in, this page shows no text for the AI to read. It may need an account or only work inside an app. Use a public page, or download the material and upload it as a PDF.",
      "หากไม่เข้าสู่ระบบ หน้านี้ไม่มีข้อความให้ AI อ่าน อาจต้องใช้บัญชีหรือเปิดได้เฉพาะในแอป ใช้หน้าที่เป็นสาธารณะ หรือดาวน์โหลดเนื้อหาแล้วอัปโหลดเป็นไฟล์ PDF",
    ),
  },
  WEBSITE_UNREACHABLE: {
    title: t("We couldn't open this link", "เปิดลิงก์นี้ไม่ได้"),
    text: t(
      "Check that the address is correct and that the page opens in a private browser window, then try again.",
      "ตรวจสอบว่าที่อยู่ถูกต้อง และเปิดหน้าได้ในหน้าต่างไม่ระบุตัวตน (private window) แล้วลองอีกครั้ง",
    ),
  },
};

export const quizLanguage = {
  untitled: t("Untitled quiz", "แบบทดสอบไม่มีชื่อ"),
  tabQuestions: t("Questions", "คำถาม"),
  tabSettings: t("Settings", "ตั้งค่า"),
  tabMonitor: t("Monitor", "ติดตามการสอบ"),
  assignStudents: t("Assign students", "มอบหมายนักเรียน"),
  tabQuestionsDescription: t("Write and arrange the quiz questions", "เขียนและจัดลำดับคำถามในแบบทดสอบ"),
  tabSettingsDescription: t("Schedule, time limit, scoring and test mode", "กำหนดเวลา เวลาทำ การให้คะแนน และโหมดสอบ"),
  tabMonitorDescription: t("Follow students while they take the quiz", "ติดตามนักเรียนระหว่างทำแบบทดสอบ"),
  deleteQuiz: t("Delete", "ลบ"),
  deleteQuizTitle: t("Delete this quiz?", "ลบแบบทดสอบนี้?"),
  deleteQuizText: t(
    "Questions, students' answers and scores will be removed. This can't be undone.",
    "คำถาม คำตอบ และคะแนนของนักเรียนจะถูกลบ และไม่สามารถกู้คืนได้",
  ),
  deleteAssignmentTitle: t("Delete this assignment?", "ลบงานนี้?"),
  deleteAssignmentText: t(
    "Files, students' work and scores will be removed. This can't be undone.",
    "ไฟล์ งานของนักเรียน และคะแนนจะถูกลบ และไม่สามารถกู้คืนได้",
  ),
  deleteButton: t("Delete", "ลบ"),
  cancel: t("Cancel", "ยกเลิก"),
  deleted: t("Deleted", "ลบแล้ว"),
  publish: t("Publish", "เผยแพร่"),
  unpublish: t("Move to draft", "ย้ายไปแบบร่าง"),
  published: t("Published", "เผยแพร่แล้ว"),
  draft: t("Draft", "แบบร่าง"),
  needQuestionsToPublish: t(
    "Add at least one question before publishing",
    "เพิ่มคำถามอย่างน้อย 1 ข้อก่อนเผยแพร่",
  ),
  totalPoints: (l: Language, n: number) =>
    l === "th" ? `คะแนนเต็ม ${n}` : `${n} points total`,

  // Questions tab
  newQuestion: t("New question", "เพิ่มคำถาม"),
  typeSingle: t("Single answer", "ตอบได้ข้อเดียว"),
  typeMultiple: t("Multiple answers", "ตอบได้หลายข้อ"),
  typeFillBlank: t("Fill in the blank", "เติมคำในช่องว่าง"),
  questionLabel: (l: Language, n: number) =>
    l === "th" ? `ข้อ ${n}` : `Question ${n}`,
  promptPlaceholder: t("Type the question", "พิมพ์คำถาม"),
  points: t("Points", "คะแนน"),
  option: t("Option", "ตัวเลือก"),
  addOption: t("Add option", "เพิ่มตัวเลือก"),
  maxOptions: t("Up to 6 choices per question", "เพิ่มได้สูงสุด 6 ตัวเลือกต่อข้อ"),
  markCorrect: t("Mark as correct", "ตั้งเป็นคำตอบที่ถูก"),
  correct: t("Correct", "ถูก"),
  removeOption: t("Remove option", "ลบตัวเลือก"),
  addBlank: t("Add blank at cursor", "เพิ่มช่องว่างที่ตำแหน่งเคอร์เซอร์"),
  blankLabel: (l: Language, n: number) =>
    l === "th" ? `ช่องว่าง ${n}` : `Blank ${n}`,
  acceptedAnswers: t("Accepted answers", "คำตอบที่ยอมรับ"),
  acceptedHint: t(
    "Press Enter to add. Case and extra spaces are ignored.",
    "กด Enter เพื่อเพิ่ม ไม่สนตัวพิมพ์เล็ก-ใหญ่และช่องว่างเกิน",
  ),
  addAnswerPlaceholder: t("Add an accepted answer", "เพิ่มคำตอบที่ยอมรับ"),
  addImage: t("Add image", "เพิ่มรูปภาพ"),
  attachFile: t("Attach file", "แนบไฟล์"),
  attachHint: t("PDF, video or audio · up to 200 MB", "PDF วิดีโอ หรือเสียง · ไม่เกิน 200 MB"),
  replace: t("Replace", "เปลี่ยน"),
  remove: t("Remove", "ลบ"),
  uploadingFile: (l: Language, percent: number, loaded: string, total: string) =>
    l === "th"
      ? `กำลังอัปโหลด ${percent}% · ${loaded} จาก ${total}`
      : `Uploading ${percent}% · ${loaded} of ${total}`,
  cancelUpload: t("Cancel upload", "ยกเลิกการอัปโหลด"),
  fileTooLarge: (l: Language, kind: string, limit: string, actual: string) =>
    l === "th"
      ? `ไฟล์${kind}นี้มีขนาด ${actual} เกินขีดจำกัด ${limit}`
      : `This ${kind.toLowerCase()} is ${actual}. The limit is ${limit}.`,
  fileNotSupported: t(
    "This file type isn't supported. Use PDF, MP4/WebM/MOV video, or MP3/M4A/WAV/OGG/AAC audio.",
    "ไม่รองรับไฟล์ประเภทนี้ ใช้ไฟล์ PDF วิดีโอ MP4/WebM/MOV หรือเสียง MP3/M4A/WAV/OGG/AAC",
  ),
  fileEmpty: t("This file is empty", "ไฟล์นี้ว่างเปล่า"),
  kindLabel: (l: Language, kind: "IMAGE" | "PDF" | "VIDEO" | "AUDIO") =>
    ({
      IMAGE: l === "th" ? "รูปภาพ" : "Image",
      PDF: "PDF",
      VIDEO: l === "th" ? "วิดีโอ" : "Video",
      AUDIO: l === "th" ? "เสียง" : "Audio",
    })[kind],
  openPdf: t("Open", "เปิด"),
  closePdf: t("Close", "ปิด"),
  pdfPage: (l: Language, n: number, total: number) =>
    l === "th" ? `หน้า ${n} จาก ${total}` : `Page ${n} of ${total}`,
  zoomIn: t("Zoom in", "ขยาย"),
  zoomOut: t("Zoom out", "ย่อ"),
  pdfLoadError: t("Couldn't open this PDF", "เปิดไฟล์ PDF นี้ไม่ได้"),
  retry: t("Try again", "ลองอีกครั้ง"),
  mediaLoadError: t("Couldn't load this file", "โหลดไฟล์นี้ไม่ได้"),
  removeImage: t("Remove image", "ลบรูปภาพ"),
  imageTooLarge: t(
    "The image must be 5 MB or smaller",
    "รูปภาพต้องมีขนาดไม่เกิน 5 MB",
  ),
  imageNotSupported: t("Please choose an image file", "กรุณาเลือกไฟล์รูปภาพ"),
  uploadingImage: t("Uploading image…", "กำลังอัปโหลดรูปภาพ…"),
  questionImageAlt: t("Question image", "รูปภาพประกอบคำถาม"),
  preview: t("Preview", "ตัวอย่าง"),
  save: t("Save", "บันทึก"),
  saved: t("Saved", "บันทึกแล้ว"),
  unsaved: t("Unsaved changes", "ยังไม่ได้บันทึก"),
  delete: t("Delete", "ลบ"),
  deleteConfirm: t("Delete this question?", "ลบคำถามนี้หรือไม่?"),
  dragToReorder: t("Drag to reorder", "ลากเพื่อเรียงลำดับ"),
  emptyTitle: t("No questions yet", "ยังไม่มีคำถาม"),
  emptyHint: t(
    "Add your first question to build the quiz.",
    "เพิ่มคำถามข้อแรกเพื่อเริ่มสร้างแบบทดสอบ",
  ),
  lockedBanner: t(
    "Students have started this quiz, so questions are locked. Duplicate it to make changes.",
    "มีนักเรียนเริ่มทำแบบทดสอบแล้ว จึงแก้ไขคำถามไม่ได้ ให้ทำสำเนาเพื่อแก้ไข",
  ),
  duplicate: t("Duplicate quiz", "ทำสำเนาแบบทดสอบ"),
  blankNeedsAnswer: t(
    "Every blank needs at least one accepted answer before you can save.",
    "ทุกช่องว่างต้องมีคำตอบที่ยอมรับอย่างน้อย 1 คำตอบก่อนบันทึก",
  ),
  unsavedTitle: t("You have unsaved questions", "มีคำถามที่ยังไม่ได้บันทึก"),
  unsavedText: t(
    "Changes you have not saved will be lost.",
    "การแก้ไขที่ยังไม่ได้บันทึกจะหายไป",
  ),
  unsavedPublishText: t(
    "Students will get the last saved version. Changes you have not saved are not included.",
    "นักเรียนจะได้รับฉบับที่บันทึกล่าสุด การแก้ไขที่ยังไม่ได้บันทึกจะไม่ถูกรวมไปด้วย",
  ),
  leaveAnyway: t("Leave without saving", "ออกโดยไม่บันทึก"),
  publishAnyway: t("Publish anyway", "เผยแพร่ต่อ"),
  keepEditing: t("Keep editing", "แก้ไขต่อ"),

  // Page load
  loadQuizFailed: t("Could not load this quiz.", "โหลดแบบทดสอบไม่สำเร็จ"),
  notAQuiz: t("This classwork is not a quiz.", "งานนี้ไม่ใช่แบบทดสอบ"),
  backToClasswork: t("Back to classwork", "กลับไปที่หน้างาน"),

  // Export to other subjects
  exportDone: t("Export finished", "ส่งออกเสร็จแล้ว"),
  exportFailedTitle: t("Export failed", "ส่งออกไม่สำเร็จ"),
  exportResult: (l: Language, succeeded: number, total: number) =>
    l === "th"
      ? `ส่งออกไปยัง ${succeeded} จาก ${total} วิชา`
      : `Exported to ${succeeded} of ${total} subject${total === 1 ? "" : "s"}`,
  exportQuizDraftNote: t(
    "Quiz copies are created as Draft. Publish them in each subject when ready.",
    "สำเนาแบบทดสอบถูกสร้างเป็นแบบร่าง ให้เผยแพร่ในแต่ละวิชาเมื่อพร้อม",
  ),

  // Settings tab
  description: t("Instructions", "คำชี้แจง"),
  beginDate: t("Opens at", "เปิดให้ทำเมื่อ"),
  dueDate: t("Due at", "กำหนดส่ง"),
  noDueDate: t("No due date", "ไม่มีกำหนดส่ง"),
  beginDateRequired: t(
    "Choose when the quiz opens",
    "กรุณาเลือกวันเวลาที่เปิดให้ทำ",
  ),
  scoring: t("Scoring", "การให้คะแนน"),
  allOrNothing: t("All or nothing", "ถูกทั้งหมดจึงได้คะแนน"),
  allOrNothingHint: t(
    "Full points only when the answer is exactly right.",
    "ได้คะแนนเต็มเมื่อตอบถูกทั้งหมดเท่านั้น",
  ),
  partial: t("Partial credit", "ให้คะแนนบางส่วน"),
  partialHint: t(
    "Points for each right choice or blank; wrong choices take points away.",
    "ได้คะแนนตามตัวเลือกหรือช่องว่างที่ถูก ตัวเลือกที่ผิดจะถูกหักคะแนน",
  ),
  timeLimit: t("Time limit (minutes)", "จำกัดเวลา (นาที)"),
  timeLimitHint: t("Leave empty for no limit.", "เว้นว่างหากไม่จำกัดเวลา"),
  shuffleQuestions: t("Shuffle question order", "สลับลำดับคำถาม"),
  shuffleOptions: t("Shuffle answer options", "สลับลำดับตัวเลือก"),
  testMode: t("Test mode", "โหมดสอบ"),
  testModeHint: t(
    "Records when students leave the screen, switch apps, use a translator, paste or press screenshot keys, and shows a cheating-risk score on the monitor. Nothing is blocked; you decide.",
    "บันทึกเมื่อนักเรียนออกจากหน้าจอ สลับแอป ใช้ตัวแปลภาษา วางข้อความ หรือกดปุ่มจับภาพหน้าจอ และแสดงคะแนนความเสี่ยงการทุจริตในหน้าติดตาม ระบบไม่บล็อก ครูเป็นผู้ตัดสิน",
  ),
  showAnswers: t(
    "Show correct answers after submitting",
    "แสดงเฉลยหลังส่งคำตอบ",
  ),
  allowViewScore: t(
    "Students can see their score",
    "นักเรียนดูคะแนนของตนเองได้",
  ),
  selfStudy: t("Self-study", "โหมดฝึกทำเอง"),
  selfStudyHint: t(
    "Students try again until they reach the pass mark. Only then can they hand in, with their best score.",
    "นักเรียนทำซ้ำได้จนกว่าจะถึงเกณฑ์ผ่าน แล้วจึงส่งงานได้ด้วยคะแนนที่ดีที่สุด",
  ),
  passMark: t("Pass mark", "เกณฑ์ผ่าน"),
  passMarkHint: t(
    "Share of the quiz's points, 1 to 100",
    "ร้อยละของคะแนนเต็ม 1 ถึง 100",
  ),
  selfStudyTurnsOff: t("Off while Self-study is on.", "ปิดไว้ขณะเปิดโหมดฝึกทำเอง"),
  selfStudyNotes: t(
    "Students always see their practice score. The due date does not hand the quiz in for them, and nothing goes to the Grade table until they hand in.",
    "นักเรียนเห็นคะแนนฝึกของตนเองเสมอ เมื่อถึงกำหนดส่งระบบจะไม่ส่งให้อัตโนมัติ และคะแนนจะไปตารางคะแนนเมื่อนักเรียนกดส่งเท่านั้น",
  ),

  // Monitor tab
  refreshing: t("Updates every 10 seconds", "อัปเดตทุก 10 วินาที"),
  statStarted: t("Started", "เริ่มแล้ว"),
  statAnswering: t("Answering", "กำลังทำ"),
  statAway: t("Away now", "ออกจากหน้าจอ"),
  statSubmitted: t("Submitted", "ส่งแล้ว"),
  statHighRisk: t("High risk", "ความเสี่ยงสูง"),
  colStudent: t("Student", "นักเรียน"),
  colStatus: t("Status", "สถานะ"),
  colProgress: t("Progress", "ความคืบหน้า"),
  colRisk: t("Risk", "ความเสี่ยง"),
  colLastSeen: t("Last seen", "เห็นล่าสุด"),
  colBest: t("Best score", "คะแนนดีที่สุด"),
  colTries: t("Tries", "จำนวนครั้ง"),
  triesCount: (l: Language, n: number) =>
    l === "th" ? `${n} ครั้ง` : `${n} ${n === 1 ? "try" : "tries"}`,
  statPassed: (l: Language, percent: number) =>
    l === "th" ? `ผ่าน ${percent}% แล้ว` : `Passed ${percent}%`,
  stillTrying: t("Still trying", "กำลังฝึก"),
  passedNotIn: t("Passed, not handed in", "ผ่านแล้ว ยังไม่ส่ง"),
  noStudents: t(
    "No students are assigned yet",
    "ยังไม่มีนักเรียนที่ได้รับมอบหมาย",
  ),
  loadFailed: t(
    "Could not load this quiz. It will retry automatically.",
    "โหลดข้อมูลแบบทดสอบไม่สำเร็จ ระบบจะลองใหม่อัตโนมัติ",
  ),
  status: (l: Language, s: QuizMonitorStatus) =>
    ({
      NOT_STARTED: t("Not started", "ยังไม่เริ่ม"),
      ANSWERING: t("Answering", "กำลังทำ"),
      AWAY: t("Away now", "ออกจากหน้าจอ"),
      SUBMITTED: t("Submitted", "ส่งแล้ว"),
    })[s](l),
  riskLow: t("Low", "ต่ำ"),
  riskMedium: t("Medium", "ปานกลาง"),
  riskHigh: t("High", "สูง"),
  ruleBased: t("Rule-based estimate", "ประเมินจากกฎ"),
  jevPattern: (
    l: Language,
    p: QuizRiskPattern | null,
    confidence: number | null,
  ) => {
    const label = p
      ? {
          NORMAL: t("Normal test-taking", "ทำข้อสอบตามปกติ"),
          CONNECTIVITY: t(
            "Mostly connection gaps",
            "ส่วนใหญ่เป็นปัญหาการเชื่อมต่อ",
          ),
          DISTRACTED: t(
            "Distracted, no sign of lookup",
            "เสียสมาธิ ไม่พบการค้นหาคำตอบ",
          ),
          OUTSIDE_HELP: t(
            "Likely outside help",
            "น่าจะมีความช่วยเหลือจากภายนอก",
          ),
        }[p](l)
      : t("AI estimate", "ประเมินโดย AI")(l);
    const pct =
      confidence === null ? "" : ` · ${Math.round(confidence * 100)}%`;
    return `${label}${pct}`;
  },

  // Student panel
  summary: t("Summary", "สรุป"),
  exits: t("Left the screen", "ออกจากหน้าจอ"),
  timeAway: t("Time away", "เวลาที่ออกไป"),
  longestAway: t("Longest away", "ออกนานที่สุด"),
  translator: t("Translator detected", "ตรวจพบตัวแปลภาษา"),
  pastes: t("Paste attempts", "พยายามวางข้อความ"),
  screenshots: t("Screenshot keys", "กดปุ่มจับภาพหน้าจอ"),
  connectionGaps: t("Connection gaps", "การเชื่อมต่อขาดหาย"),
  timeline: t("Timeline", "ลำดับเหตุการณ์"),
  noEvents: t("No events recorded", "ไม่มีเหตุการณ์ที่บันทึกไว้"),
  event: (l: Language, type: QuizIntegrityEventType) =>
    ({
      HIDDEN: t("Left the quiz screen", "ออกจากหน้าแบบทดสอบ"),
      VISIBLE: t("Came back", "กลับมาที่หน้าแบบทดสอบ"),
      BLUR: t("Window lost focus", "หน้าต่างไม่ได้โฟกัส"),
      FOCUS: t("Window focused again", "กลับมาโฟกัสหน้าต่าง"),
      TRANSLATE_DETECTED: t("Translator detected", "ตรวจพบตัวแปลภาษา"),
      COPY_ATTEMPT: t("Tried to copy", "พยายามคัดลอก"),
      PASTE_ATTEMPT: t("Tried to paste", "พยายามวาง"),
      FULLSCREEN_EXIT: t("Left full screen", "ออกจากโหมดเต็มจอ"),
      SCREENSHOT_KEY: t("Pressed a screenshot key", "กดปุ่มจับภาพหน้าจอ"),
      HEARTBEAT_GAP: t("Connection gap", "การเชื่อมต่อขาดหาย"),
      PAGE_HIDE: t("Page hidden", "หน้าถูกซ่อน"),
      PAGE_SHOW: t("Page shown", "หน้าแสดงอีกครั้ง"),
    })[type](l),
  answers: t("Answers", "คำตอบ"),
  notAnswered: t("Not answered", "ไม่ได้ตอบ"),
  notGradedYet: t("Not graded yet", "ยังไม่ได้ตรวจ"),
  studentAnswer: t("Student", "นักเรียน"),
  key: t("Key", "เฉลย"),
  scoreOf: (l: Language, max: number) =>
    l === "th" ? `จาก ${max}` : `of ${max}`,
  overridden: t("Edited by teacher", "ครูแก้คะแนน"),
  total: t("Total", "รวม"),
  resetAttempt: t("Reset attempt", "รีเซ็ตการทำแบบทดสอบ"),
  resetConfirm: t(
    "This deletes the student's answers and records so they can start again.",
    "การรีเซ็ตจะลบคำตอบและบันทึกของนักเรียน เพื่อให้เริ่มทำใหม่ได้",
  ),
  close: t("Close", "ปิด"),

  // Autosave
  autosaveWaiting: t("Unsaved changes", "ยังไม่ได้บันทึก"),
  autosaveSaving: t("Saving…", "กำลังบันทึก…"),
  autosaveSaved: t("Saved", "บันทึกแล้ว"),
  autosaveRetrying: t(
    "Couldn't save, retrying…",
    "บันทึกไม่สำเร็จ กำลังลองใหม่…",
  ),
  autosaveError: t(
    "Couldn't save. Check your connection and press Save.",
    "บันทึกไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วกดบันทึก",
  ),
  notSavedBecause: (l: Language, reason: string) =>
    l === "th" ? `ยังไม่บันทึก: ${reason}` : `Not saved: ${reason}`,
  needsAttention: (l: Language, reason: string) =>
    l === "th" ? `ต้องแก้ไข: ${reason}` : `Needs attention: ${reason}`,
  blockPrompt: t("write the question", "พิมพ์คำถาม"),
  blockTwoOptions: t("add at least 2 options", "เพิ่มตัวเลือกอย่างน้อย 2 ข้อ"),
  blockOptionText: t("fill in every option", "กรอกตัวเลือกให้ครบ"),
  blockPickOne: t(
    "mark exactly one correct answer",
    "เลือกคำตอบที่ถูกต้อง 1 ข้อ",
  ),
  blockPickAtLeastOne: t(
    "mark at least one correct answer",
    "เลือกคำตอบที่ถูกต้องอย่างน้อย 1 ข้อ",
  ),
  blockNeedBlank: t("add a blank to the sentence", "เพิ่มช่องว่างในประโยค"),
  blockBlankAnswer: t(
    "give every blank an accepted answer",
    "ใส่คำตอบที่ยอมรับให้ทุกช่องว่าง",
  ),
  unsavedCount: (l: Language, n: number) =>
    l === "th"
      ? `มี ${n} รายการที่ยังบันทึกไม่ได้`
      : `${n} ${n === 1 ? "change isn't" : "changes aren't"} saved`,
  unsavedFixText: t(
    "Fix the highlighted parts or leave without those changes.",
    "แก้ไขส่วนที่ไฮไลต์ไว้ หรือออกโดยไม่บันทึกการแก้ไขเหล่านั้น",
  ),

  // Student preview
  studentPreview: t("Student preview", "มุมมองนักเรียน"),
  previewHint: t(
    "Try the quiz like a student. Nothing here is sent or graded for real.",
    "ลองทำแบบทดสอบแบบนักเรียน ไม่มีการส่งหรือบันทึกคะแนนจริง",
  ),
  previewUnsaved: t("Unsaved", "ยังไม่บันทึก"),
  previewEmpty: t(
    "Add a question to see the preview.",
    "เพิ่มคำถามเพื่อดูตัวอย่าง",
  ),
  previewQuestionOf: (l: Language, i: number, n: number) =>
    l === "th" ? `ข้อ ${i} จาก ${n}` : `Question ${i} of ${n}`,
  previewPrev: t("Previous", "ก่อนหน้า"),
  previewNext: t("Next", "ถัดไป"),
  previewCheck: t("Check answer", "ตรวจคำตอบ"),
  previewCheckAll: t("Check all", "ตรวจทั้งหมด"),
  previewReset: t("Reset", "เริ่มใหม่"),
  previewCorrect: t("Correct", "ถูกต้อง"),
  previewIncorrect: t("Not quite", "ยังไม่ถูก"),
  previewPartly: t("Partly right", "ถูกบางส่วน"),
  previewPointsEarned: (l: Language, got: number, max: number) =>
    l === "th" ? `ได้ ${got} จาก ${max} คะแนน` : `${got} / ${max} points`,
  previewAnswerKey: t("Answer", "เฉลย"),
  previewAccepted: t("Accepted answers", "คำตอบที่ยอมรับ"),
  previewScore: t("Preview score", "คะแนนจากการลองทำ"),
  previewShuffleNote: t(
    "Students see the questions or options in a shuffled order.",
    "นักเรียนจะเห็นคำถามหรือตัวเลือกแบบสลับลำดับ",
  ),
  previewTimerNote: (l: Language, minutes: number) =>
    l === "th"
      ? `นักเรียนมีเวลา ${minutes} นาที (ไม่จับเวลาในตัวอย่าง)`
      : `Students get ${minutes} minutes (no timer in the preview).`,
  previewTestModeNote: t(
    "Test mode is on for students.",
    "นักเรียนจะทำในโหมดสอบ",
  ),
  previewChooseOne: t("Choose one answer", "เลือกคำตอบเดียว"),
  previewChooseAll: t("Choose all that apply", "เลือกได้หลายคำตอบ"),

  // AI generation — entry points
  generateWithAi: t("Generate with AI", "สร้างด้วย AI"),
  writeAQuestion: t("Write a question", "เขียนคำถามเอง"),
  generateNeedsDraft: t(
    "Move the quiz to draft to generate questions with AI.",
    "ย้ายแบบทดสอบไปเป็นแบบร่างก่อน จึงจะสร้างคำถามด้วย AI ได้",
  ),
  generationLocked: t(
    "Questions are being generated. Editing is paused until it finishes.",
    "กำลังสร้างคำถามอยู่ จะแก้ไขได้อีกครั้งเมื่อเสร็จ",
  ),

  // AI generation — dialog
  generateTitle: t("Generate questions with AI", "สร้างคำถามด้วย AI"),
  generateSubtitle: t(
    "Give it a PDF, an image, a YouTube video or a web page and it writes the questions for you.",
    "ใส่ไฟล์ PDF รูปภาพ วิดีโอ YouTube หรือลิงก์เว็บไซต์ แล้ว AI จะเขียนคำถามให้",
  ),
  sourceFile: t("Upload file", "อัปโหลดไฟล์"),
  sourceYoutube: t("YouTube link", "ลิงก์ YouTube"),
  sourceWebsite: t("Website link", "ลิงก์เว็บไซต์"),
  dropFileHint: t(
    "Drop a PDF or image here, or browse · PDF up to 50 MB, image up to 5 MB",
    "วางไฟล์ PDF หรือรูปภาพที่นี่ หรือเลือกไฟล์ · PDF ไม่เกิน 50 MB รูปภาพไม่เกิน 5 MB",
  ),
  generationFileNotSupported: t(
    "This file type isn't supported. Use a PDF or an image.",
    "ไม่รองรับไฟล์ประเภทนี้ ใช้ไฟล์ PDF หรือรูปภาพ",
  ),
  youtubePlaceholder: t(
    "https://www.youtube.com/watch?v=…",
    "https://www.youtube.com/watch?v=…",
  ),
  websitePlaceholder: t("https://example.com/article", "https://example.com/article"),
  numberOfQuestions: t("Number of questions", "จำนวนคำถาม"),
  questionTypes: t("Question types", "ประเภทคำถาม"),
  choicesPerQuestion: t("Choices per question", "จำนวนตัวเลือกต่อข้อ"),
  outputLanguage: t("Language", "ภาษาของคำถาม"),
  extraInstructions: t("Extra instructions (optional)", "คำสั่งเพิ่มเติม (ไม่บังคับ)"),
  extraInstructionsPlaceholder: t(
    "e.g. Focus on chapter 2, use simple words for grade 4, include one question about the diagram",
    "เช่น เน้นบทที่ 2, ใช้คำง่าย ๆ สำหรับ ป.4, มีคำถามเกี่ยวกับแผนภาพ 1 ข้อ",
  ),
  generationsLeft: (l: Language, used: number, limit: number) => {
    const left = Math.max(0, limit - used);
    return l === "th"
      ? `สร้างได้อีก ${left} จาก ${limit} ครั้งในเดือนนี้`
      : `${left} of ${limit} generation${limit === 1 ? "" : "s"} left this month`;
  },
  quotaReached: t(
    "Your school has used all of this month's AI generations. It resets on the 1st.",
    "โรงเรียนของคุณใช้สิทธิ์สร้างด้วย AI ของเดือนนี้ครบแล้ว จะเริ่มนับใหม่วันที่ 1 ของเดือนถัดไป",
  ),
  generate: t("Generate", "สร้างคำถาม"),

  // AI generation — active / failed card
  queuedTitle: t("Queued…", "อยู่ในคิว…"),
  generatingTitle: t("We're generating your quiz…", "กำลังสร้างแบบทดสอบของคุณ…"),
  generatingBody: t(
    "This usually takes about a minute. You can close this page and come back later — the questions will be here.",
    "โดยปกติใช้เวลาประมาณ 1 นาที คุณปิดหน้านี้แล้วกลับมาทีหลังได้ คำถามจะอยู่ที่นี่",
  ),
  generatingStepRead: t("Reading the source", "กำลังอ่านต้นฉบับ"),
  generatingStepWrite: t("Writing questions", "กำลังเขียนคำถาม"),
  generatingStepCheck: t("Checking answers", "กำลังตรวจคำตอบ"),
  generationFailed: t("Generation failed", "สร้างคำถามไม่สำเร็จ"),
  tryAgain: t("Try again", "ลองอีกครั้ง"),
  dismiss: t("Dismiss", "ปิด"),
  generatedCount: (l: Language, n: number) =>
    l === "th"
      ? `เพิ่มคำถาม ${n} ข้อแล้ว`
      : `Added ${n} question${n === 1 ? "" : "s"}`,
  /** "10 questions" for the card's meta row (what the job was asked for). */
  questionCountLabel: (l: Language, n: number) =>
    l === "th" ? `${n} ข้อ` : `${n} question${n === 1 ? "" : "s"}`,

  // AI generation — job.error codes
  generationError: generationErrorCopy,
  /** Localized reason for a failed job; unknown or missing codes read as INTERNAL. */
  generationErrorText: (l: Language, code: string | null | undefined) => {
    const map = generationErrorCopy as Record<string, (language: Language) => string>;
    return (map[code ?? ""] ?? generationErrorCopy.INTERNAL)(l);
  },
  // AI generation — submit refused because the website link is not public
  websiteSourceError: websiteSourceErrorCopy,

  // AI generation — form validation
  formIssue: {
    noSource: t("Choose a PDF or image first.", "กรุณาเลือกไฟล์ PDF หรือรูปภาพก่อน"),
    badYoutube: t(
      "Paste a YouTube video link, e.g. https://youtu.be/…",
      "วางลิงก์วิดีโอ YouTube เช่น https://youtu.be/…",
    ),
    badUrl: t(
      "Paste a full web address starting with http:// or https://",
      "วางลิงก์เว็บไซต์แบบเต็มที่เริ่มด้วย http:// หรือ https://",
    ),
    noTypes: t("Choose at least one question type.", "เลือกประเภทคำถามอย่างน้อย 1 แบบ"),
    badCount: t("Choose between 1 and 30 questions.", "เลือกจำนวนคำถามระหว่าง 1 ถึง 30 ข้อ"),
    badChoices: t(
      "Choose between 2 and 6 choices per question.",
      "เลือกจำนวนตัวเลือกระหว่าง 2 ถึง 6 ตัวเลือกต่อข้อ",
    ),
    tooLongInstructions: t(
      "Extra instructions must be 1000 characters or fewer.",
      "คำสั่งเพิ่มเติมต้องไม่เกิน 1000 ตัวอักษร",
    ),
  },
};
