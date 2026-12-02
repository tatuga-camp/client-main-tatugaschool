import { Language } from "../../interfaces";

export const subjectDataLanguage = {
  moreInfo: (language: Language) => {
    switch (language) {
      case "en":
        return "More Info & Edit";
      case "th":
        return "ข้อมูลเพิ่มเติม และแก้ไข";
      default:
        return "More Info & Edit";
    }
  },
  educationYear: (language: Language) => {
    switch (language) {
      case "en":
        return "Education Year";
      case "th":
        return "ปีการศึกษา";
      default:
        return "Education Year";
    }
  },
  code: (language: Language) => {
    switch (language) {
      case "en":
        return "Subject Code";
      case "th":
        return "รหัสเข้ารายวิชา";
      default:
        return "Subject Code";
    }
  },
  invite: (language: Language) => {
    switch (language) {
      case "en":
        return "Invite";
      case "th":
        return "เชิญ Co-teacher";
      default:
        return "Invite";
    }
  },
  qrCode: (language: Language) => {
    switch (language) {
      case "en":
        return "QR Code Subject";
      case "th":
        return "QR Code สำหรับเข้าวิชา";
      default:
        return "QR Code Subject";
    }
  },
  line: (language: Language) => {
    switch (language) {
      case "en":
        return "Connect to Line";
      case "th":
        return "เชื่อมต่อกับลาย";
      default:
        return "Connect to Line";
    }
  },
  noStudentsTitle: (language: Language) => {
    switch (language) {
      case "en":
        return "No students yet";
      case "th":
        return "ยังไม่มีนักเรียน";
      default:
        return "No students yet";
    }
  },
  noStudentsBody: (language: Language) => {
    switch (language) {
      case "en":
        return "Students are added at the classroom level, not in the subject. Go to the classroom this subject belongs to and add students there — they will be automatically included in every subject linked to that classroom.";
      case "th":
        return "นักเรียนถูกเพิ่มที่ระดับชั้นเรียน ไม่ใช่ในรายวิชา กรุณาไปที่ชั้นเรียนของรายวิชานี้และเพิ่มนักเรียน ระบบจะเพิ่มนักเรียนเข้าทุกรายวิชาที่เชื่อมกับชั้นเรียนนี้โดยอัตโนมัติ";
      default:
        return "Students are added at the classroom level, not in the subject. Go to the classroom this subject belongs to and add students there — they will be automatically included in every subject linked to that classroom.";
    }
  },
  goToClassroom: (language: Language) => {
    switch (language) {
      case "en":
        return "Go to Classroom";
      case "th":
        return "ไปที่ชั้นเรียน";
      default:
        return "Go to Classroom";
    }
  },
  noStudentsLater: (language: Language) => {
    switch (language) {
      case "en":
        return "Later";
      case "th":
        return "ภายหลัง";
      default:
        return "Later";
    }
  },
};

export const settingOnSubjectDataLanguage = {
  general: (language: Language) => {
    switch (language) {
      case "en":
        return "General Settings";
      case "th":
        return "การตั้งค่าทั่วไป";
      default:
        return "General Settings";
    }
  },
  generalDescription: (language: Language) => {
    switch (language) {
      case "en":
        return "Manage your general settings";
      case "th":
        return "จัดการการตั้งค่าทั่วไปของคุณ";
      default:
        return "Manage your general settings";
    }
  },
  info: (language: Language) => {
    switch (language) {
      case "en":
        return "Subject Infomation";
      case "th":
        return "ข้อมูลวิชา";
      default:
        return "Subject Infomation";
    }
  },
  subjectId: (language: Language) => {
    switch (language) {
      case "en":
        return "Subject ID";
      case "th":
        return "ไอดีรายวิชา";
      default:
        return "Subject ID";
    }
  },
  connectClassId: (language: Language) => {
    switch (language) {
      case "en":
        return "The Subject Connect To Class ID";
      case "th":
        return "ไอดีชั้นเรียนที่เชื่อมกับรายวิชานี้";
      default:
        return "The Subject Connect To Class ID";
    }
  },
  code: (language: Language) => {
    switch (language) {
      case "en":
        return "Subject Code";
      case "th":
        return "รหัสเข้ารายวิชา";
      default:
        return "Subject Code";
    }
  },
  name: (language: Language) => {
    switch (language) {
      case "en":
        return "Subject Name";
      case "th":
        return "ชื่อรายวิชา";
      default:
        return "Subject Name";
    }
  },
  description: (language: Language) => {
    switch (language) {
      case "en":
        return "Description";
      case "th":
        return "คำอธิบายรายวิชา";
      default:
        return "Description";
    }
  },
  educationYear: (language: Language) => {
    switch (language) {
      case "en":
        return "Education Year";
      case "th":
        return "ปีที่ศึกษา";
      default:
        return "Education Year";
    }
  },
  save: (language: Language) => {
    switch (language) {
      case "en":
        return "Save Changes";
      case "th":
        return "บันทึกการเปลี่ยนแปลง";
      default:
        return "Save Changes";
    }
  },
  subjectPermission: (language: Language) => {
    switch (language) {
      case "en":
        return "Subject Permission";
      case "th":
        return "การอนุญาตต่าง ๆ ";
      default:
        return "Subject Permission";
    }
  },
  allowDelete: (language: Language) => {
    switch (language) {
      case "en":
        return "Allow Student To Delete Their Work";
      case "th":
        return "อนุญาตให้นักเรียนลบผลงานของตนเอง";
      default:
        return "Allow Student To Delete Their Work";
    }
  },
  allowViewScore: (language: Language) => {
    switch (language) {
      case "en":
        return "Allow Student To View Overall Score";
      case "th":
        return "อนุญาตให้นักเรียนดูคะแนนรวมของตนเอง";
      default:
        return "Allow Student To View Overall Score";
    }
  },
  allowViewGrade: (language: Language) => {
    switch (language) {
      case "en":
        return "Allow Student To View Grade";
      case "th":
        return "อนุญาตให้นักเรียนดูเกรดของตนเอง";
      default:
        return "Allow Student To View Grade";
    }
  },
  allowViewAttendance: (language: Language) => {
    switch (language) {
      case "en":
        return "Allow Student To View Attendance Record";
      case "th":
        return "อนุญาตให้นักเรียนดูบันทึกการเข้าเรียนของตนเอง";
      default:
        return "Allow Student To View Attendance Record";
    }
  },
  allowStudentViewScoreOnAssignment: (language: Language) => {
    switch (language) {
      case "en":
        return "Allow Student To View Assignment Score";
      case "th":
        return "อนุญาตให้นักเรียนดูคะแนนของชิ้นงานที่มอบหมาย";
      default:
        return "Allow Student To View Assignment Score";
    }
  },
  allowStudentDoneAssignmentInOrder: (language: Language) => {
    switch (language) {
      case "en":
        return "Allow student to complete assignment in order";
      case "th":
        return "อนุญาตให้นักเรียนทำชิ้นงานที่มอบหมายตามลำดับ";
      default:
        return "Allow student to complete assignment in order";
    }
  },
  allowHideStudentList: (language: Language) => {
    switch (language) {
      case "en":
        return "Allow teacher to hide student list from students when login to subject";
      case "th":
        return "อนุญาตให้ครูซ่อนรายชื่อนักเรียนจากนักเรียนในหน้ารายวิชา";
      default:
        return "Allow teacher to hide student list from students when login to subject";
    }
  },
  allowSendNotificationOnStudentOnAssignmentToLine: (language: Language) => {
    switch (language) {
      case "en":
        return "Allow sending notification to Line when student submits assignment";
      case "th":
        return "อนุญาตให้ส่งการแจ้งเตือนไปยัง Line เมื่อนักเรียนส่งงาน";
      default:
        return "Allow sending notification to Line when student submits assignment";
    }
  },
  allowSendNotificationOnAssignmentToLine: (language: Language) => {
    switch (language) {
      case "en":
        return "Allow sending notification to Line when assignment is created";
      case "th":
        return "อนุญาตให้ส่งการแจ้งเตือนไปยัง Line เมื่อมีการสร้างชิ้นงาน";
      default:
        return "Allow sending notification to Line when assignment is created";
    }
  },
  allowSendNotificationMorningSummaryToLine: (language: Language) => {
    switch (language) {
      case "en":
        return "Allow sending morning summary notification to Line";
      case "th":
        return "อนุญาตให้ส่งสรุปข้อมูลช่วงเช้าไปยัง Line";
      default:
        return "Allow sending morning summary notification to Line";
    }
  },
  allowSendNotificationOnAnnouncementToLine: (language: Language) => {
    switch (language) {
      case "en":
        return "Notify LINE group when an announcement is posted";
      case "th":
        return "แจ้งเตือนกลุ่ม LINE เมื่อมีประกาศใหม่";
      default:
        return "Notify LINE group when an announcement is posted";
    }
  },
  coTeacher: (language: Language) => {
    switch (language) {
      case "en":
        return "Manage Co-Teacher";
      case "th":
        return "จัดการครูผู้สอนร่วม";
      default:
        return "Manage Co-Teacher";
    }
  },
  studentSetting: (language: Language) => {
    switch (language) {
      case "en":
        return "Students Setting";
      case "th":
        return "การตั้งค่านักเรียน";
      default:
        return "Students Setting";
    }
  },
  studentSettingDescription: (language: Language) => {
    switch (language) {
      case "en":
        return "Manage Students / Import Student Here";
      case "th":
        return "จัดการนักเรียน ลบนักเรียนออกรายวิชา หรือเพิ่มเข้าจากที่นี้";
      default:
        return "Manage Students / Import Student Here";
    }
  },
  listOnStudent: (language: Language) => {
    switch (language) {
      case "en":
        return "Student Lists On The Subject";
      case "th":
        return "รายชื่อนักเรียนในวิชานี้";
      default:
        return "Student Lists On The Subject";
    }
  },
  listOnStudentDescription: (language: Language) => {
    switch (language) {
      case "en":
        return "You cannot add student from another class to this subject. Once you create subject and add a class to this subject, the student will be automatically added to this subject. You can only disable a student from this subject not delete them.";
      case "th":
        return "คุณไม่สามารถเพิ่มนักเรียนจากห้องเรียนอื่นเข้ามาในวิชานี้ได้ เมื่อคุณสร้างวิชาและเพิ่มห้องเรียนให้กับวิชานี้แล้ว นักเรียนจะถูกเพิ่มเข้ามาในวิชานี้โดยอัตโนมัติ คุณสามารถปิดการใช้งานนักเรียนในวิชานี้ได้ แต่ไม่สามารถลบนักเรียนออกได้";
      default:
        return "You cannot add student from another class to this subject. Once you create subject and add a class to this subject, the student will be automatically added to this subject. You can only disable a student from this subject not delete them.";
    }
  },
  deleteSubject: (language: Language) => {
    switch (language) {
      case "en":
        return "Delete This Subject";
      case "th":
        return "ลบรายวิชา";
      default:
        return "Delete This Subject";
    }
  },
  deleteSubjectDescription: (language: Language) => {
    switch (language) {
      case "en":
        return "Once you delete this subject, all data will be lost and cannot be recovered. Please be careful.";
      case "th":
        return "เมื่อลบวิชานี้ ข้อมูลทั้งหมดจะสูญหายและไม่สามารถกู้คืนได้ โปรดดำเนินการด้วยความระมัดระวัง";
      default:
        return "Once you delete this subject, all data will be lost and cannot be recovered. Please be careful.";
    }
  },
};

export const footerOnSubjectDataLangugae = {
  StopWatch: (language: Language) => {
    switch (language) {
      case "en":
        return "Stop Watch";
      case "th":
        return "จับเวลา";
      default:
        return "Stop Watch";
    }
  },
  NoisyDetector: (language: Language) => {
    switch (language) {
      case "en":
        return "Noisy Detector";
      case "th":
        return "ตรวจจับเสียงดัง";
      default:
        return "Noisy Detector";
    }
  },
  QRCodeGenerator: (language: Language) => {
    switch (language) {
      case "en":
        return "QR Code Generator";
      case "th":
        return "สร้าง QR Code";
      default:
        return "QR Code Generator";
    }
  },
  Bingo: (language: Language) =>
    language === "th" ? "สร้างบิงโก" : "Bingo Generator",
  Attendance: (language: Language) => {
    switch (language) {
      case "en":
        return "Attendance";
      case "th":
        return "เช็คชื่อ";
      default:
        return "Attendance";
    }
  },
  AttendanceQRCode: (language: Language) => {
    switch (language) {
      case "en":
        return "Attendance QRCode";
      case "th":
        return "เช็คชื่อด้วย QR Code";
      default:
        return "Attendance QRCode";
    }
  },
  WheelOfName: (language: Language) => {
    switch (language) {
      case "en":
        return "Wheel of Names";
      case "th":
        return "วงล้อสุ่มชื่อ";
      default:
        return "Wheel of Names";
    }
  },
  SlidePicker: (language: Language) => {
    switch (language) {
      case "en":
        return "Slide Picker";
      case "th":
        return "สไลด์สุ่มชื่อ";
      default:
        return "Slide Picker";
    }
  },
  CardPicker: (language: Language) => {
    switch (language) {
      case "en":
        return "Card Picker";
      case "th":
        return "การ์ดสุ่มชื่อ";
      default:
        return "Card Picker";
    }
  },
  TreasurePicker: (language: Language) => {
    switch (language) {
      case "th":
        return "หีบสุ่มชื่อ";
      default:
        return "Treasure Chest";
    }
  },
  FacePicker: (language: Language) => {
    switch (language) {
      case "en":
        return "Face Picker";
      case "th":
        return "สุ่มด้วยใบหน้า";
      default:
        return "Face Picker";
    }
  },
  WordCloud: (language: Language) => {
    switch (language) {
      case "en":
        return "Word Cloud";
      case "th":
        return "เวิร์ดคลาวด์";
      default:
        return "Word Cloud";
    }
  },
};

export const footerGroupLanguage = {
  Attendance: (language: Language) =>
    language === "th" ? "เช็คชื่อ" : "Attendance",
  Pickers: (language: Language) => (language === "th" ? "สุ่มชื่อ" : "Pickers"),
  Tools: (language: Language) => (language === "th" ? "เครื่องมือ" : "Tools"),
  Activities: (language: Language) =>
    language === "th" ? "กิจกรรม" : "Activities",
} as const;

export const attendanceCheckerDataLanugae = {
  title: (language: Language) => {
    switch (language) {
      case "en":
        return "Attendance Checker";
      case "th":
        return "เช็คชื่อ";
      default:
        return "Attendance Checker";
    }
  },
  description: (language: Language) => {
    switch (language) {
      case "en":
        return "You can check the attendance of the students here";
      case "th":
        return "คุณสามารถเช็คชื่อของนักเรียนในรายการต่าง ๆ ได้ที่นี้";
      default:
        return "You can check the attendance of the students here";
    }
  },
  startDate: (language: Language) => {
    switch (language) {
      case "en":
        return "Start Date";
      case "th":
        return "เลือกเวลาเริ่ม";
      default:
        return "Start Date";
    }
  },
  endDate: (language: Language) => {
    switch (language) {
      case "en":
        return "End Date";
      case "th":
        return "เลือกเวลาจบ";
      default:
        return "End Date";
    }
  },
  addNote: (language: Language) => {
    switch (language) {
      case "en":
        return "Add Note";
      case "th":
        return "เพิ่มโน๊ต";
      default:
        return "Add Note";
    }
  },
  back: (language: Language) => {
    switch (language) {
      case "en":
        return "Back";
      case "th":
        return "ย้อนกลับ";
      default:
        return "Back";
    }
  },
  create: (language: Language) => {
    switch (language) {
      case "en":
        return "Create";
      case "th":
        return "สร้าง";
      default:
        return "Create";
    }
  },
  update: (language: Language) => {
    switch (language) {
      case "en":
        return "Update";
      case "th":
        return "อัพเดต";
      default:
        return "Update";
    }
  },
} as const;

export const attendanceQRCodeDatLanguage = {
  title: (language: Language) => {
    switch (language) {
      case "en":
        return "Attendance Checker By QR Code";
      case "th":
        return "เช็คชื่อด้วย QR Code";
      default:
        return "Attendance Checker By QR Code";
    }
  },

  description: (language: Language) => {
    switch (language) {
      case "en":
        return "You can create qr code for students to check attendance by themselve";
      case "th":
        return "คุณสามารถสร้าง QR code สำหรับให้นักเรียนเช็คชื่อได้ด้วยตัวเอง";
      default:
        return "You can create qr code for students to check attendance by themselve";
    }
  },

  qrSetting: (language: Language) => {
    switch (language) {
      case "en":
        return "QR Code Setting";
      case "th":
        return "ตั้งค่า QR Code";
      default:
        return "QR Code Setting";
    }
  },

  qrSettingDescription: (language: Language) => {
    switch (language) {
      case "en":
        return "Manage Your QR code setting here such as set expire time.";
      case "th":
        return "จัดการตั้งค่าต่างๆ ของ QR Code ได้ที่นี้";
      default:
        return "Manage Your QR code setting here such as set expire time.";
    }
  },

  qrAllowToScan: (language: Language) => {
    switch (language) {
      case "en":
        return "This Qr Code will be allowed to scan at";
      case "th":
        return "QR Code อนุญาตให้แสกนเมื่อ";
      default:
        return "This Qr Code will be allowed to scan at";
    }
  },

  qrExpire: (language: Language) => {
    switch (language) {
      case "en":
        return "This Qr Code will exipre in the next";
      case "th":
        return "Qr Code จะหมดอายุเมื่อ";
      default:
        return "This Qr Code will exipre in the next";
    }
  },

  qrAllowStudent: (language: Language) => {
    switch (language) {
      case "en":
        return "Allow student to scan multiple times";
      case "th":
        return "อนุญาตให้นักเรียนแสกนได้หลายครั้ง";
      default:
        return "Allow student to scan multiple times";
    }
  },

  create: (language: Language) => {
    switch (language) {
      case "en":
        return "Create";
      case "th":
        return "สร้าง";
      default:
        return "Create";
    }
  },
} as const;

export const classworksDataLanguage = {
  create: (language: Language) => {
    switch (language) {
      case "en":
        return "Create Classwork";
      case "th":
        return "สร้างชิ้นงาน";
      default:
        return "Create Classwork";
    }
  },
  import: (language: Language) => {
    switch (language) {
      case "en":
        return "Import Classwork";
      case "th":
        return "นำเข้าชิ้นงาน";
      default:
        return "Import Classwork";
    }
  },
  title: (language: Language) => {
    switch (language) {
      case "en":
        return "Classworks";
      case "th":
        return "มอบหมายงานในรายวิชา";
      default:
        return "Classworks";
    }
  },
  description: (language: Language) => {
    switch (language) {
      case "en":
        return "You can assign a task to your students here and track their progress";
      case "th":
        return "คุณสามารถมอบหมายงานนักเรียน และดูความคืบหน้าของชิ้นงานได้ที่นี้";
      default:
        return "You can assign a task to your students here and track their progress";
    }
  },
  tabClasswork: (language: Language) => {
    switch (language) {
      case "en":
        return "Classwork";
      case "th":
        return "ชิ้นงาน";
      default:
        return "Classwork";
    }
  },
  searchPlaceholder: (language: Language) => {
    switch (language) {
      case "en":
        return "Search classwork";
      case "th":
        return "ค้นหาชิ้นงาน";
      default:
        return "Search classwork";
    }
  },
  clearSearch: (language: Language) => {
    switch (language) {
      case "en":
        return "Clear search";
      case "th":
        return "ล้างการค้นหา";
      default:
        return "Clear search";
    }
  },
  filterAll: (language: Language) => {
    switch (language) {
      case "en":
        return "All";
      case "th":
        return "ทั้งหมด";
      default:
        return "All";
    }
  },
  filterToReview: (language: Language) => {
    switch (language) {
      case "en":
        return "To review";
      case "th":
        return "รอตรวจ";
      default:
        return "To review";
    }
  },
  filterPublished: (language: Language) => {
    switch (language) {
      case "en":
        return "Published";
      case "th":
        return "เผยแพร่แล้ว";
      default:
        return "Published";
    }
  },
  filterDraft: (language: Language) => {
    switch (language) {
      case "en":
        return "Draft";
      case "th":
        return "แบบร่าง";
      default:
        return "Draft";
    }
  },
  emptyTitle: (language: Language) => {
    switch (language) {
      case "en":
        return "No classwork yet";
      case "th":
        return "ยังไม่มีชิ้นงาน";
      default:
        return "No classwork yet";
    }
  },
  emptyDescription: (language: Language) => {
    switch (language) {
      case "en":
        return "Create an assignment, material or video quiz, or import one from another subject.";
      case "th":
        return "สร้างงาน เอกสาร หรือแบบทดสอบวิดีโอ หรือนำเข้าจากรายวิชาอื่น";
      default:
        return "Create an assignment, material or video quiz, or import one from another subject.";
    }
  },
  noResults: (language: Language) => {
    switch (language) {
      case "en":
        return "No classwork matches your search or filters";
      case "th":
        return "ไม่พบชิ้นงานที่ตรงกับการค้นหาหรือตัวกรอง";
      default:
        return "No classwork matches your search or filters";
    }
  },
  clearFilters: (language: Language) => {
    switch (language) {
      case "en":
        return "Clear filters";
      case "th":
        return "ล้างตัวกรอง";
      default:
        return "Clear filters";
    }
  },
  reorderHint: (language: Language) => {
    switch (language) {
      case "en":
        return "Clear search and filters to reorder classwork";
      case "th":
        return "ล้างการค้นหาและตัวกรองเพื่อจัดลำดับชิ้นงาน";
      default:
        return "Clear search and filters to reorder classwork";
    }
  },
  composerPrompt: (language: Language) => {
    switch (language) {
      case "en":
        return "Share an update with your class…";
      case "th":
        return "แจ้งข่าวสารให้นักเรียนในรายวิชา…";
      default:
        return "Share an update with your class…";
    }
  },
  noAnnouncements: (language: Language) => {
    switch (language) {
      case "en":
        return "No announcements yet";
      case "th":
        return "ยังไม่มีประกาศ";
      default:
        return "No announcements yet";
    }
  },
  noAnnouncementsDescription: (language: Language) => {
    switch (language) {
      case "en":
        return "Post updates, reminders or files for the whole class.";
      case "th":
        return "โพสต์ข่าวสาร การแจ้งเตือน หรือไฟล์ให้ทั้งชั้นเรียน";
      default:
        return "Post updates, reminders or files for the whole class.";
    }
  },
  importShort: (language: Language) => {
    switch (language) {
      case "en":
        return "Import";
      case "th":
        return "นำเข้า";
      default:
        return "Import";
    }
  },
  rubricsShort: (language: Language) => {
    switch (language) {
      case "en":
        return "Rubrics";
      case "th":
        return "เกณฑ์รูบิก";
      default:
        return "Rubrics";
    }
  },
} as const;

const pick = (language: Language, th: string, en: string) =>
  language === "th" ? th : en;

export const lineGroupLanguage = {
  title: (language: Language) => pick(language, "กลุ่ม LINE", "LINE groups"),
  connectAnother: (language: Language) =>
    pick(language, "เชื่อมต่อกลุ่มเพิ่ม", "Connect another group"),
  allowAssignment: (language: Language) =>
    pick(language, "งานใหม่", "New assignment"),
  allowMorningSummary: (language: Language) =>
    pick(language, "สรุปยามเช้า", "Morning summary"),
  allowAnnouncement: (language: Language) =>
    pick(language, "ประกาศ", "Announcement"),
  allowAi: (language: Language) => pick(language, "ถามตอบ AI", "AI questions"),
  disconnect: (language: Language) =>
    pick(language, "ยกเลิกการเชื่อมต่อ", "Disconnect"),
  waiting: (language: Language) =>
    pick(language, "รอการยืนยัน", "Waiting for confirmation"),
  later: (language: Language) => pick(language, "ไว้ทีหลัง", "Later"),
  manageInSettings: (language: Language) =>
    pick(language, "จัดการในหน้าตั้งค่า", "Manage in settings"),
  empty: (language: Language) =>
    pick(
      language,
      "ยังไม่ได้เชื่อมต่อกลุ่ม LINE",
      "No LINE group connected yet",
    ),
  emptyDescription: (language: Language) =>
    pick(
      language,
      "เชื่อมต่อกลุ่ม LINE ของห้องเรียนเพื่อส่งการแจ้งเตือนของรายวิชานี้เข้ากลุ่ม",
      "Connect a class LINE group to send this subject's notifications to it.",
    ),
  warning: (language: Language) =>
    pick(
      language,
      "ยืนยันเฉพาะเมื่อคุณเป็นผู้เพิ่มบอทเข้ากลุ่มนี้เอง กลุ่มนี้จะได้รับการแจ้งเตือนของรายวิชา และสามารถถาม AI เกี่ยวกับคะแนนของนักเรียนได้",
      "Only confirm if you added the bot to this group yourself. This group will receive this subject's notifications and can ask the AI about students' scores.",
    ),
  confirmQuestion: (language: Language, groupName: string) =>
    pick(
      language,
      `เชื่อมต่อรายวิชานี้กับกลุ่ม LINE «${groupName}» หรือไม่?`,
      `Connect this subject to LINE group «${groupName}»?`,
    ),
  confirm: (language: Language) => pick(language, "ยืนยัน", "Confirm"),
  deny: (language: Language) => pick(language, "ปฏิเสธ", "Deny"),
  cancel: (language: Language) => pick(language, "ยกเลิก", "Cancel"),
  disconnectConfirm: (language: Language) =>
    pick(
      language,
      "คุณแน่ใจหรือไม่ว่าต้องการยกเลิกการเชื่อมต่อ?",
      "Are you sure you want to disconnect?",
    ),
  connected: (language: Language) =>
    pick(language, "กลุ่มที่เชื่อมต่อแล้ว", "Connected groups"),
  loadError: (language: Language) =>
    pick(
      language,
      "โหลดรายการกลุ่ม LINE ไม่สำเร็จ",
      "Could not load the LINE groups",
    ),
  retry: (language: Language) => pick(language, "ลองอีกครั้ง", "Try again"),
} as const;
