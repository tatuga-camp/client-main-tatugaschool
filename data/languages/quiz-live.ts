import { Language } from "../../interfaces";

const pick = (language: Language, en: string, th: string) =>
  language === "th" ? th : en;

export const quizLiveLanguage = {
  // Play live button and blocked reasons
  playLive: (l: Language) => pick(l, "Play live", "เล่นสด"),
  blockEmpty: (l: Language) =>
    pick(l, "Add a question to play live", "เพิ่มคำถามก่อนจึงจะเล่นสดได้"),
  blockNeedsPublished: (l: Language) =>
    pick(
      l,
      "Publish the quiz to play it live with this class",
      "เผยแพร่แบบทดสอบก่อนเล่นสดกับห้องนี้",
    ),
  blockArchived: (l: Language) =>
    pick(l, "This subject is archived", "รายวิชานี้ถูกเก็บถาวรแล้ว"),
  blockGenerating: (l: Language) =>
    pick(
      l,
      "Questions are being generated. Please wait.",
      "กำลังสร้างคำถาม กรุณารอสักครู่",
    ),

  // Set-up sheet
  sheetTitle: (l: Language) => pick(l, "Play live", "เล่นสด"),
  sheetClose: (l: Language) => pick(l, "Close", "ปิด"),
  questionCount: (l: Language, count: number) =>
    pick(l, `${count} questions`, `${count} ข้อ`),
  whoCanJoin: (l: Language) => pick(l, "Who can join", "ใครเข้าร่วมได้"),
  accessSubject: (l: Language) => pick(l, "This class", "ห้องเรียนนี้"),
  accessPublic: (l: Language) =>
    pick(l, "Anyone with the QR code", "ใครก็ได้ที่มี QR code"),
  publicNote: (l: Language) =>
    pick(
      l,
      "Scores of a public game stay in the game. They do not go to the Grade table.",
      "คะแนนของเกมสาธารณะอยู่ในเกมเท่านั้น จะไม่ถูกส่งไปตารางคะแนน",
    ),
  questionOnPhones: (l: Language) =>
    pick(l, "Question on phones", "แสดงคำถามบนมือถือ"),
  questionOnPhonesHint: (l: Language) =>
    pick(
      l,
      "Off = only on the teacher's screen",
      "ปิด = แสดงเฉพาะบนหน้าจอครู",
    ),
  speedBonus: (l: Language) => pick(l, "Speed bonus", "โบนัสความเร็ว"),
  speedBonusHint: (l: Language) =>
    pick(
      l,
      "Faster correct answer = more points",
      "ตอบถูกเร็วขึ้น = ได้คะแนนมากขึ้น",
    ),
  sound: (l: Language) => pick(l, "Music and sounds", "เพลงและเสียง"),
  soundHint: (l: Language) =>
    pick(l, "Can be changed during the game", "เปลี่ยนได้ระหว่างเล่น"),
  timePerQuestion: (l: Language) =>
    pick(l, "Time per question", "เวลาต่อข้อ"),
  seconds: (l: Language, n: number) => pick(l, `${n} s`, `${n} วิ`),
  gameStyle: (l: Language) => pick(l, "Game style", "รูปแบบเกม"),
  styleClassic: (l: Language) => pick(l, "Classic", "คลาสสิก"),
  stylePlay: (l: Language) => pick(l, "Play", "Play"),
  comingSoon: (l: Language) => pick(l, "coming soon", "เร็วๆ นี้"),
  styleClassicHint: (l: Language) =>
    pick(
      l,
      "Classic: every question once. Scores of a class game can go to the Grade table.",
      "คลาสสิก: ทุกข้อเล่นหนึ่งครั้ง คะแนนของเกมในห้องส่งไปตารางคะแนนได้",
    ),
  hiddenByLive: (l: Language) =>
    pick(
      l,
      "A live game always shows the right answers and everyone's score, so this quiz's test mode, hidden answers and hidden score settings do not apply.",
      "เกมสดแสดงเฉลยและคะแนนของทุกคนเสมอ การตั้งค่าโหมดสอบ การซ่อนเฉลย และการซ่อนคะแนนของแบบทดสอบนี้จึงไม่มีผล",
    ),
  openLobby: (l: Language) => pick(l, "Open the lobby", "เปิดห้องรอ"),
  opening: (l: Language) => pick(l, "Opening...", "กำลังเปิด..."),
  createFailed: (l: Language) =>
    pick(l, "Could not start the live game", "เริ่มเกมสดไม่สำเร็จ"),

  // Host screen
  lobbyTitle: (l: Language) => pick(l, "Waiting for players", "รอผู้เล่น"),
  joinCode: (l: Language) => pick(l, "Join code", "รหัสเข้าร่วม"),
  scanToJoin: (l: Language) => pick(l, "Scan to join", "สแกนเพื่อเข้าร่วม"),
  playersCount: (l: Language, n: number) =>
    pick(l, n === 1 ? "1 player" : `${n} players`, `${n} คน`),
  start: (l: Language) => pick(l, "Start", "เริ่ม"),
  needOnePlayer: (l: Language) =>
    pick(l, "Waiting for the first player", "รอผู้เล่นคนแรก"),
  next: (l: Language) => pick(l, "Next", "ถัดไป"),
  skip: (l: Language) => pick(l, "Skip", "ข้าม"),
  pause: (l: Language) => pick(l, "Pause", "หยุดชั่วคราว"),
  resume: (l: Language) => pick(l, "Resume", "เล่นต่อ"),
  endGame: (l: Language) => pick(l, "End game", "จบเกม"),
  questionOf: (l: Language, n: number, total: number) =>
    pick(l, `Question ${n} of ${total}`, `ข้อ ${n} จาก ${total}`),
  answeredCount: (l: Language, n: number, total: number) =>
    pick(l, `${n} of ${total} answered`, `ตอบแล้ว ${n} จาก ${total}`),
  paused: (l: Language) => pick(l, "Paused", "หยุดชั่วคราว"),
  reconnecting: (l: Language) =>
    pick(l, "Reconnecting...", "กำลังเชื่อมต่อใหม่..."),
  connectionLost: (l: Language) =>
    pick(l, "The connection to the game was closed", "การเชื่อมต่อกับเกมถูกปิด"),
  soundOn: (l: Language) => pick(l, "Sound on", "เปิดเสียง"),
  soundOff: (l: Language) => pick(l, "Sound off", "ปิดเสียง"),
  fullscreen: (l: Language) => pick(l, "Fullscreen", "เต็มจอ"),
  kick: (l: Language) => pick(l, "Remove player", "นำผู้เล่นออก"),
  endConfirmTitle: (l: Language) =>
    pick(l, "End the game now?", "จบเกมตอนนี้ใช่ไหม"),
  endConfirmSave: (l: Language) =>
    pick(l, "End and save scores", "จบและบันทึกคะแนน"),
  endConfirmDiscard: (l: Language) =>
    pick(l, "End without saving", "จบโดยไม่บันทึก"),

  // Final
  finalTitle: (l: Language) => pick(l, "Final results", "ผลสุดท้าย"),
  gradesSaved: (l: Language) =>
    pick(
      l,
      "Scores were saved to the Grade table.",
      "บันทึกคะแนนลงตารางคะแนนแล้ว",
    ),
  gradesNotSaved: (l: Language) =>
    pick(
      l,
      "Scores were not saved to the Grade table.",
      "ไม่ได้บันทึกคะแนนลงตารางคะแนน",
    ),
  openGrades: (l: Language) => pick(l, "Open the Grade table", "เปิดตารางคะแนน"),
  backToQuiz: (l: Language) => pick(l, "Back to the quiz", "กลับไปที่แบบทดสอบ"),
  resumeGame: (l: Language) =>
    pick(l, "A live game is running. Resume it", "มีเกมสดที่กำลังเล่นอยู่ เล่นต่อ"),
};
