// What the server gives every new subject besides its rosters: point items,
// attendance tables with their statuses, and grade rules. Copied from server
// src/subject/subject-defaults.ts, the gradeRule list in
// src/subject/subject.service.ts createSubject, and the "Default" table in
// src/attendance-table/attendance-table.service.ts createAttendanceTable
// (checked 2026-12-02). Like the server, the country of the school decides
// between the Thai and the English set, not the display language.

import type {
  AttendanceStatusList,
  Classroom,
  Grade,
  GradeRule,
  ScoreOnSubject,
  Subject,
} from "../../../interfaces";
import type { DemoAttendanceTable, DemoStore } from "../../store";
import { newDemoId, timestamp } from "../responses";

type DefaultScore = {
  title: string;
  icon: string;
  blurHash: string;
  score: number;
};

type DefaultTable = {
  title: string;
  description: string;
  statusLists: { title: string; value: number; color: string }[];
};

const AVATAR = "https://storage.tatugaschool.com/AVATAR";

const DEFAULT_SCORES: DefaultScore[] = [
  {
    title: "Good Job",
    icon: `${AVATAR}/Good-job.webp`,
    blurHash: "UEO{GV?D05-m~9WDIqah0NWV08M~X_ows.ov",
    score: 1,
  },
  {
    title: "Well Done",
    icon: `${AVATAR}/Well-Done.webp`,
    blurHash: "UlMi|;xpE4n+IrWDs.bFIqahE5bY~QovIrjI",
    score: 1,
  },
  {
    title: "Keep It Up",
    icon: `${AVATAR}/Keep-It-Up.webp`,
    blurHash: "UAPPF5^z05?W~RRlNIoe05WC07IY~QxrD-WD",
    score: 1,
  },
  {
    title: "Excellent",
    icon: `${AVATAR}/Excellent.webp`,
    blurHash: "UAP63q^z06?C^}WCM~a#05WC07Ir~jt5E4oe",
    score: 1,
  },
  {
    title: "Needs Improvement",
    icon: `${AVATAR}/Needs-Improvement.webp`,
    blurHash: "UAPPF5^z05?W~RRlNIoe05WC07IY~QxrD-WD",
    score: -1,
  },
];

const THAI_DESIRABLE_CHARACTERISTICS: DefaultScore[] = [
  {
    title: "รักชาติ ศาสน์ กษัตริย์",
    icon: `${AVATAR}/Love-Nation-Religion-King.webp`,
    blurHash: "UJLpGu?90Cs;~dR-E3ob05R.xoWowQxVV|Ro",
  },
  {
    title: "ซื่อสัตย์สุจริต",
    icon: `${AVATAR}/Honesty.webp`,
    blurHash: "UKLpfV^J06tQ}-XlIqwv05RRt7Nd$zxCNLR-",
  },
  {
    title: "มีวินัย",
    icon: `${AVATAR}/Discipline.webp`,
    blurHash: "UDL:YP^r0B-q~b-pE4oZ07E3$|Nd=|osItN4",
  },
  {
    title: "ใฝ่เรียนรู้",
    icon: `${AVATAR}/Eager-To-Learn.webp`,
    blurHash: "UKLM?,~Q02^b=UROT3o$0EEOrqE4xaWYnhsk",
  },
  {
    title: "อยู่อย่างพอเพียง",
    icon: `${AVATAR}/Sufficiency.webp`,
    blurHash: "UFM6XZ^Q0AxV_AJO9vjc05Sh-nR+%1#rIvbF",
  },
  {
    title: "มุ่งมั่นในการทำงาน",
    icon: `${AVATAR}/Dedication.webp`,
    blurHash: "UKLpTA}~0A-X.N-7IsS}0AIpxWI[-TkRNJV_",
  },
  {
    title: "รักความเป็นไทย",
    icon: `${AVATAR}/Love-Of-Thainess.webp`,
    blurHash: "UML|09W@0BR+~KM|IYWC06n#s8j[-.o#Nfs.",
  },
  {
    title: "มีจิตสาธารณะ",
    icon: `${AVATAR}/Public-Mind.webp`,
    blurHash: "UGMY#r$~04xp?*k9I0e=05WWw|R-=LoLO+k8",
  },
].map((characteristic) => ({ ...characteristic, score: 1 }));

const GRADE_RULES: GradeRule[] = [
  { min: 80, max: 100, grade: "4" },
  { min: 75, max: 79, grade: "3.5" },
  { min: 70, max: 74, grade: "3" },
  { min: 65, max: 69, grade: "2.5" },
  { min: 60, max: 64, grade: "2" },
  { min: 55, max: 59, grade: "1.5" },
  { min: 50, max: 54, grade: "1" },
  { min: 0, max: 49, grade: "0" },
];

const DONE_COLOR = "#22c55e";
const NOT_DONE_COLOR = "#ef4444";

const englishAttendanceTable = (subjectTitle: string): DefaultTable => ({
  title: "Default",
  description: "Attendance table for " + subjectTitle,
  statusLists: [
    { title: "Present", value: 1, color: "#22c55e" },
    { title: "Late", value: 1, color: "#eab308" },
    { title: "Sick", value: 1, color: "#f97316" },
    { title: "Absent", value: -1, color: "#ef4444" },
    { title: "Holiday", value: 1, color: "#0ea5e9" },
  ],
});

const thaiAttendanceTable = (subjectTitle: string): DefaultTable => ({
  title: "ตารางเข้าเรียน",
  description: `ตารางเข้าเรียนวิชา ${subjectTitle}`,
  statusLists: [
    { title: "มาเรียน", value: 1, color: "#22c55e" },
    { title: "มาสาย", value: 1, color: "#eab308" },
    { title: "ลาป่วย", value: 1, color: "#f97316" },
    { title: "ขาดเรียน", value: -1, color: "#ef4444" },
    { title: "วันหยุด", value: 1, color: "#0ea5e9" },
  ],
});

const PRIMARY_TRACKING_TABLES: DefaultTable[] = [
  {
    title: "ตารางดื่มนม",
    description: "บันทึกการดื่มนมของนักเรียน",
    statusLists: [
      { title: "ดื่ม", value: 1, color: DONE_COLOR },
      { title: "ไม่ดื่ม", value: 0, color: NOT_DONE_COLOR },
    ],
  },
  {
    title: "ตารางแปรงฟัน",
    description: "บันทึกการแปรงฟันของนักเรียน",
    statusLists: [
      { title: "แปรงฟัน", value: 1, color: DONE_COLOR },
      { title: "ไม่แปรงฟัน", value: 0, color: NOT_DONE_COLOR },
    ],
  },
  {
    title: "ตารางเงินออม",
    description: "บันทึกเงินออมของนักเรียน ยอดรวมแสดงเป็นบาท",
    statusLists: [
      { amount: 1, color: "#94a3b8" },
      { amount: 5, color: "#64748b" },
      { amount: 10, color: "#ca8a04" },
      { amount: 20, color: "#16a34a" },
      { amount: 50, color: "#2563eb" },
      { amount: 100, color: "#dc2626" },
    ].map(({ amount, color }) => ({
      title: `${amount} บาท`,
      value: amount,
      color,
    })),
  },
];

const THAILAND_NAMES = ["thailand", "ประเทศไทย", "ไทย"];

const isThaiSchool = (country: string | null | undefined): boolean =>
  THAILAND_NAMES.includes(country?.trim().toLowerCase() ?? "");

const trackingTablesFor = (level: string): DefaultTable[] =>
  /primary|ประถมศึกษา/i.test(level) ? PRIMARY_TRACKING_TABLES : [];

/** Adds the defaults of a new subject to `store`. Nothing is saved here. */
export function addSubjectDefaults(
  store: DemoStore,
  subject: Subject,
  classroom: Classroom,
): void {
  const now = timestamp();
  const owner = { subjectId: subject.id, schoolId: subject.schoolId };
  const thai = isThaiSchool(store.school.country);

  const grade: Grade = {
    id: newDemoId(),
    createAt: now,
    updateAt: now,
    gradeRules: GRADE_RULES.map((rule) => ({ ...rule })),
    ...owner,
  };
  store.grades.push(grade);

  const scores = thai ? THAI_DESIRABLE_CHARACTERISTICS : DEFAULT_SCORES;
  for (const score of scores) {
    const item: ScoreOnSubject = {
      id: newDemoId(),
      createAt: now,
      updateAt: now,
      ...score,
      isDeleted: false,
      weight: null,
      maxScore: null,
      ...owner,
    };
    store.scoreOnSubjects.push(item);
  }

  const tables = [
    thai
      ? thaiAttendanceTable(subject.title)
      : englishAttendanceTable(subject.title),
    ...trackingTablesFor(classroom.level),
  ];
  for (const table of tables) {
    const tableId = newDemoId();
    const statusLists: AttendanceStatusList[] = table.statusLists.map(
      (status) => ({
        id: newDemoId(),
        createAt: now,
        updateAt: now,
        ...status,
        isHidden: false,
        attendanceTableId: tableId,
        ...owner,
      }),
    );
    const row: DemoAttendanceTable = {
      id: tableId,
      createAt: now,
      updateAt: now,
      title: table.title,
      description: table.description,
      ...owner,
      statusLists,
    };
    store.attendanceTables.push(row);
  }
}

/** Drops everything addSubjectDefaults made for the subject. */
export function removeSubjectDefaults(store: DemoStore, subjectId: string): void {
  store.grades = store.grades.filter((row) => row.subjectId !== subjectId);
  store.scoreOnSubjects = store.scoreOnSubjects.filter(
    (row) => row.subjectId !== subjectId,
  );
  store.attendanceTables = store.attendanceTables.filter(
    (row) => row.subjectId !== subjectId,
  );
}
