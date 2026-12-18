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
  createLocked: (l: Language) =>
    pick(
      l,
      "This subject is locked, so a class game cannot save scores. Choose “Anyone with the QR code” to play without saving.",
      "รายวิชานี้ถูกล็อก เกมในห้องจึงบันทึกคะแนนไม่ได้ เลือก “ใครก็ได้ที่มี QR code” เพื่อเล่นโดยไม่บันทึกคะแนน",
    ),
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
  stylePlayHint: (l: Language) =>
    pick(
      l,
      "Play: every student answers at their own speed, earns items for right answers and uses them on classmates. You only watch the scores.",
      "Play: นักเรียนแต่ละคนตอบตามจังหวะของตัวเอง ได้ไอเท็มเมื่อตอบถูกและใช้แกล้งเพื่อนได้ ครูดูคะแนนได้อย่างเดียว",
    ),
  howItEnds: (l: Language) => pick(l, "Ends by", "เกมจบเมื่อ"),
  endTime: (l: Language) => pick(l, "Time", "เวลา"),
  endPoints: (l: Language) => pick(l, "Points", "คะแนน"),
  minutes: (l: Language, n: number) => pick(l, `${n} min`, `${n} นาที`),
  pointsChoice: (l: Language, n: number) =>
    pick(l, `${n.toLocaleString("en-US")} points`, `${n.toLocaleString("en-US")} คะแนน`),
  playSpeedBonusHint: (l: Language) =>
    pick(
      l,
      "Always on in Play: points run on the 1,000-point scale.",
      "เปิดเสมอในโหมด Play: คะแนนใช้สเกล 1,000 คะแนน",
    ),
  playPhonesHint: (l: Language) =>
    pick(
      l,
      "Always on in Play: the question is only on the phones.",
      "เปิดเสมอในโหมด Play: คำถามอยู่บนมือถือเท่านั้น",
    ),
  notSavedNote: (l: Language) =>
    pick(
      l,
      "Students answer at their own speed on their phones. Scores of this game are not saved to the Grade table.",
      "นักเรียนตอบตามจังหวะของตัวเองบนมือถือ คะแนนของเกมนี้จะไม่ถูกส่งไปตารางคะแนน",
    ),
  selfStudyNote: (l: Language, percent: number) =>
    pick(
      l,
      `Self-study is on for this quiz. A live score of ${percent}% or more is saved and counts as handed in. Lower scores are not saved, so those students can keep practising.`,
      `แบบทดสอบนี้เปิดโหมดฝึกทำเอง คะแนนเกมสดตั้งแต่ ${percent}% ขึ้นไปจะถูกบันทึกและถือว่าส่งแล้ว คะแนนที่ต่ำกว่านี้จะไม่ถูกบันทึก นักเรียนจึงฝึกต่อได้`,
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
  orTypeCodeAt: (l: Language, where: string) =>
    pick(l, `or open ${where} and type the code`, `หรือเปิด ${where} แล้วพิมพ์รหัส`),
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
  firstTo: (l: Language, points: number) =>
    pick(
      l,
      `First to ${points.toLocaleString("en-US")}`,
      `ถึง ${points.toLocaleString("en-US")} คะแนนก่อนชนะ`,
    ),
  timeLeft: (l: Language, clock: string) =>
    pick(l, `${clock} left`, `เหลือ ${clock}`),
  gradesNotInTable: (l: Language) =>
    pick(
      l,
      "The scores of this game are not in the Grade table.",
      "คะแนนของเกมนี้ไม่อยู่ในตารางคะแนน",
    ),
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

  loadingGame: (l: Language) =>
    pick(l, "Loading the game...", "กำลังโหลดเกม..."),
  watchFirst: (l: Language) => pick(l, "Watch first", "ดูก่อน"),
  listenFirst: (l: Language) => pick(l, "Listen first", "ฟังก่อน"),
  startAnswering: (l: Language) => pick(l, "Start answering", "เริ่มตอบ"),
  playAgain: (l: Language) => pick(l, "Play again", "เล่นอีกครั้ง"),
  openPdf: (l: Language) => pick(l, "Open the PDF", "เปิด PDF"),
  zoomPicture: (l: Language) => pick(l, "Show the picture large", "ขยายรูป"),
  closePicture: (l: Language) => pick(l, "Close the picture", "ปิดรูป"),
  closeClip: (l: Language) => pick(l, "Close the clip", "ปิดคลิป"),
  typeOnPhones: (l: Language, n: number) =>
    pick(
      l,
      n === 1 ? "Type the answer on your phone" : `Type ${n} answers on your phone`,
      n === 1 ? "พิมพ์คำตอบบนมือถือ" : `พิมพ์คำตอบ ${n} ช่องบนมือถือ`,
    ),
  timeUp: (l: Language) => pick(l, "Time's up", "หมดเวลา"),
  answerTitle: (l: Language) => pick(l, "Answer", "เฉลย"),
  acceptedAnswers: (l: Language) =>
    pick(l, "Accepted answers", "คำตอบที่ถูก"),
  blankLabel: (l: Language, n: number) => pick(l, `Blank ${n}`, `ช่องที่ ${n}`),
  leaderboardTitle: (l: Language) => pick(l, "Who is leading", "ใครนำอยู่"),
  afterQuestion: (l: Language, n: number) =>
    pick(l, `After question ${n}`, `หลังข้อ ${n}`),
  noScoresYet: (l: Language) =>
    pick(l, "No scores yet", "ยังไม่มีคะแนน"),
  points: (l: Language, n: number) =>
    pick(l, `${n.toLocaleString()} pts`, `${n.toLocaleString()} คะแนน`),
  gameEnded: (l: Language) => pick(l, "The game has ended", "เกมจบแล้ว"),
  exitFullscreen: (l: Language) => pick(l, "Exit fullscreen", "ออกจากเต็มจอ"),
  cancel: (l: Language) => pick(l, "Cancel", "ยกเลิก"),
  pressSpace: (l: Language) =>
    pick(l, "or press the space bar", "หรือกดแป้นเว้นวรรค"),

  // Final
  finalTitle: (l: Language) => pick(l, "Final results", "ผลสุดท้าย"),
  gradesSaved: (l: Language) =>
    pick(
      l,
      "Scores were saved to the Grade table",
      "บันทึกคะแนนลงตารางคะแนนแล้ว",
    ),
  gradesNotSaved: (l: Language) =>
    pick(
      l,
      "Scores were not saved",
      "ไม่ได้บันทึกคะแนน",
    ),
  openGrades: (l: Language) => pick(l, "Open the Grade table", "เปิดตารางคะแนน"),
  backToQuiz: (l: Language) => pick(l, "Back to the quiz", "กลับไปที่แบบทดสอบ"),
  endSaveQuestion: (l: Language, played: number, total: number) =>
    pick(
      l,
      `Save these scores to the Grade table? Only ${played} of ${total} questions were played.`,
      `บันทึกคะแนนนี้ลงตารางคะแนนไหม เล่นไปเพียง ${played} จาก ${total} ข้อ`,
    ),
  dontSave: (l: Language) => pick(l, "Don't save", "ไม่บันทึก"),
  save: (l: Language) => pick(l, "Save", "บันทึก"),
  gradeCounts: (l: Language, written: number, kept: number, notGraded: number) =>
    pick(
      l,
      `${written} saved · ${kept} kept a higher score · ${notGraded} not graded`,
      `บันทึก ${written} คน · คงคะแนนเดิมที่สูงกว่า ${kept} คน · ไม่ได้ให้คะแนน ${notGraded} คน`,
    ),
  gradesPublic: (l: Language) =>
    pick(
      l,
      "Public game: scores are not saved to the Grade table",
      "เกมสาธารณะ: ไม่บันทึกคะแนนลงตารางคะแนน",
    ),
  liveStillOpen: (l: Language) =>
    pick(l, "A live game is still open", "มีเกมสดที่ยังเปิดอยู่"),
  continueGame: (l: Language) => pick(l, "Continue", "เล่นต่อ"),
  kickFailed: (l: Language) =>
    pick(l, "Could not remove the player", "นำผู้เล่นออกไม่สำเร็จ"),
  endingGame: (l: Language) => pick(l, "Ending...", "กำลังจบเกม..."),
  endFailed: (l: Language) =>
    pick(l, "Could not end the game", "จบเกมไม่สำเร็จ"),
  pauseFailed: (l: Language) =>
    pick(l, "Could not pause the game", "หยุดเกมชั่วคราวไม่สำเร็จ"),
  resumeFailed: (l: Language) =>
    pick(l, "Could not resume the game", "เล่นเกมต่อไม่สำเร็จ"),
  endSaveQuestionFinal: (l: Language) =>
    pick(
      l,
      "Save these scores to the Grade table? Skipped questions count as zero.",
      "บันทึกคะแนนนี้ลงตารางคะแนนไหม ข้อที่ข้ามไปจะนับเป็นศูนย์",
    ),
  saveScores: (l: Language) =>
    pick(l, "Save scores to the Grade table", "บันทึกคะแนนลงตารางคะแนน"),
  savingScores: (l: Language) => pick(l, "Saving...", "กำลังบันทึก..."),
  saveFailed: (l: Language) =>
    pick(l, "Could not save the scores", "บันทึกคะแนนไม่สำเร็จ"),
  gradesNotSavedRetry: (l: Language) =>
    pick(
      l,
      "Scores could not be saved. Try again.",
      "บันทึกคะแนนลงตารางคะแนนไม่สำเร็จ ลองอีกครั้ง",
    ),
  cannotReachServer: (l: Language) =>
    pick(l, "Cannot reach the game server", "ติดต่อเซิร์ฟเวอร์เกมไม่ได้"),
  oldGameOpenText: (l: Language) =>
    pick(
      l,
      "Continue that game, or end it before starting a new one.",
      "เล่นเกมนั้นต่อ หรือจบเกมนั้นก่อนเริ่มเกมใหม่",
    ),
  endOldGame: (l: Language) => pick(l, "End the old game", "จบเกมเดิม"),
  alreadyStarting: (l: Language) =>
    pick(
      l,
      "A live game of this quiz is already starting. Try again in a moment.",
      "มีเกมสดของแบบทดสอบนี้กำลังเริ่มอยู่ ลองใหม่อีกครั้งในอีกสักครู่",
    ),
  editLockedByLive: (l: Language) =>
    pick(
      l,
      "A live game of this quiz is open. End it to edit the questions.",
      "มีเกมสดของแบบทดสอบนี้เปิดอยู่ จบเกมก่อนจึงจะแก้ไขคำถามได้",
    ),
  kickConfirm: (l: Language, name: string) =>
    pick(
      l,
      `Remove ${name} from the game? They cannot join again and get no grade from this game.`,
      `นำ ${name} ออกจากเกมใช่ไหม ผู้เล่นจะเข้าร่วมอีกไม่ได้และไม่ได้คะแนนจากเกมนี้`,
    ),

  // Prank banner
  // A steal from a player with no points moves nothing: it says so instead
  // of "stole 0 points from" (same meaning as the phone's note).
  prankDid: (l: Language, kind: "meme" | "swap" | "steal", amount: number) =>
    kind === "steal" && amount <= 0
      ? pick(l, "tried to steal from", "พยายามขโมยคะแนนจาก")
      : kind === "steal"
      ? pick(
          l,
          `stole ${amount.toLocaleString("en-US")} points from`,
          `ขโมย ${amount.toLocaleString("en-US")} คะแนนจาก`,
        )
      : kind === "swap"
        ? pick(l, "swapped points with", "สลับคะแนนกับ")
        : pick(l, "sent meme answers to", "ส่งคำตอบมีมไปให้"),
  prankScore: (l: Language, before: number, after: number) =>
    pick(
      l,
      `${before.toLocaleString("en-US")} \u2192 ${after.toLocaleString("en-US")} points`,
      `${before.toLocaleString("en-US")} \u2192 ${after.toLocaleString("en-US")} คะแนน`,
    ),
  prankNothingToSteal: (l: Language) =>
    pick(l, "but they had no points to take", "แต่เขาไม่มีคะแนนให้ขโมย"),
  prankMemeNext: (l: Language) =>
    pick(l, "Their next question has silly answers", "คำถามข้อถัดไปของเขามีคำตอบตลก ๆ"),

  // Play host scene (live score list and latest pranks)
  playScoresTitle: (l: Language) => pick(l, "Live scores", "คะแนนสด"),
  playOnPhones: (l: Language) =>
    pick(l, "Students answer at their own speed on their phones", "นักเรียนตอบตามจังหวะของตัวเองบนมือถือ"),
  playScoresWaiting: (l: Language) =>
    pick(l, "Scores appear as students answer", "คะแนนจะขึ้นเมื่อนักเรียนเริ่มตอบ"),
  playMore: (l: Language, n: number) =>
    pick(l, `+ ${n.toLocaleString("en-US")} more`, `และอีก ${n.toLocaleString("en-US")} คน`),
  latestPranks: (l: Language) => pick(l, "Latest pranks", "การแกล้งล่าสุด"),
  noPranksYet: (l: Language) => pick(l, "No pranks yet", "ยังไม่มีใครแกล้งกัน"),
};
