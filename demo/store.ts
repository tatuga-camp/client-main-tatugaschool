// The demo's data: one store per topic, kept in localStorage["demo:<topic>"].
//
// loadDemoStore always hands back a separate copy, so a caller can change it
// freely and nothing is kept until saveDemoStore is called.
//
// When localStorage cannot be used (blocked, full) the store lives in memory
// for this page load and isDemoStorePersistent() turns false, so the guide can
// tell the visitor that progress will not be kept. A copy also goes to
// sessionStorage when that still works, so a reload in the same tab finds the
// same school instead of a new seed with new ids. The same goes for a
// localStorage replaced by the in-memory stand-in (demo/storageShim.ts): it
// accepts the write but keeps nothing beyond the page.

import {
  Assignment,
  AssignmentOnQuiz,
  Attendance,
  AttendanceRow,
  AttendanceStatusList,
  AttendanceTable,
  Classroom,
  CommentOnAssignment,
  FileOnAssignment,
  FileOnStudentOnAssignment,
  Grade,
  MemberOnSchool,
  ScoreOnStudent,
  ScoreOnSubject,
  School,
  Student,
  StudentOnAssignment,
  StudentOnSubject,
  Subject,
  TeacherOnSubject,
  User,
} from "../interfaces";
import { DemoTopicId, getDemoLanguage } from "./mode";
import { seedFirstSubject } from "./seeds/firstSubject";
import { seedTakeAttendance } from "./seeds/take-attendance";
import { seedAssignAndGrade } from "./seeds/assign-and-grade";
import { seedGivePoints } from "./seeds/give-points";
import { seedSubjectTools } from "./seeds/subject-tools";
import { seedGradesAndReports } from "./seeds/grades-and-reports";
import { seedMakeAQuiz } from "./seeds/make-a-quiz";
import type { DemoQuizRun } from "./quizClass";
import { isMemoryStorage } from "./storageShim";

/**
 * Raise this when the stored shape changes in a way old stores cannot follow:
 * older stores are thrown away and re-seeded. Adding a list to
 * OPTIONAL_LIST_KEYS does not need it (a missing list reads as empty).
 */
export const DEMO_STORE_VERSION = 2;

/** An attendance table as GET /v1/attendance-tables/subject/:id returns it. */
export type DemoAttendanceTable = AttendanceTable & {
  statusLists: AttendanceStatusList[];
};

export type DemoStore = {
  version: number;
  topic: DemoTopicId;
  language: "en" | "th";
  user: User;
  school: School;
  members: MemberOnSchool[];
  classrooms: Classroom[];
  students: Student[];
  subjects: Subject[];
  studentOnSubjects: StudentOnSubject[];
  teacherOnSubjects: TeacherOnSubject[];
  // What the server creates with every subject (see
  // demo/server/handlers/subjectDefaults.ts).
  scoreOnSubjects: ScoreOnSubject[];
  /** Each table carries its status list (`statusLists`), as the API returns it. */
  attendanceTables: DemoAttendanceTable[];
  /** Grade ranges (`gradeRules`) of each subject. */
  grades: Grade[];

  // Added for topics 2-7. Stores written before them have none of these
  // lists; loadDemoStore fills a missing one with [] (OPTIONAL_LIST_KEYS).
  /** One row per attendance check (a column of the attendance table). */
  attendanceRows: AttendanceRow[];
  /** One per student per attendance row. */
  attendances: Attendance[];
  assignments: Assignment[];
  /** Files the teacher attached to an assignment. */
  fileOnAssignments: FileOnAssignment[];
  /** One per student per assignment: status, score, the student's text. */
  studentOnAssignments: StudentOnAssignment[];
  /** What a student handed in (TEXT, LINK or FILE) for a studentOnAssignment. */
  fileOnStudentOnAssignments: FileOnStudentOnAssignment[];
  commentOnAssignments: CommentOnAssignment[];
  /** Points given to a student from a score item (scoreOnSubjects). */
  scoreOnStudents: ScoreOnStudent[];
  /** Questions of quizzes (Assignment type "Quiz"). */
  quizQuestions: AssignmentOnQuiz[];
  /** The simulated class taking each published quiz (demo/quizClass.ts). */
  quizRuns: DemoQuizRun[];
  /**
   * `data-guide` names a "seen" step has seen on screen (see demo/guide.ts).
   * Written by the guide, never by the fake server. Start over clears it.
   */
  seenGuides: string[];
  /**
   * Ids of schools, classrooms and subjects this demo no longer has (deleted,
   * or replaced by Start over). A page load of such a URL (browser Back, a
   * reload) is sent to the topic's start page instead of being taken for a
   * real page. Optional: stores written before this existed have none.
   */
  retiredIds?: string[];
};

const MAX_RETIRED_IDS = 300;

/** Remembers ids the demo has dropped. Changes `store`; nothing is saved here. */
export function retireDemoIds(store: DemoStore, ids: string[]): void {
  const all = [...(store.retiredIds ?? []), ...ids];
  store.retiredIds = Array.from(new Set(all)).slice(-MAX_RETIRED_IDS);
}

// Looked up on use, not at import time: the seed module imports this one for
// DEMO_STORE_VERSION, so either file may be loaded first.
const SEEDS: Record<DemoTopicId, (language: "en" | "th") => DemoStore> = {
  "first-subject": (language) => seedFirstSubject(language),
  "take-attendance": (language) => seedTakeAttendance(language),
  "assign-and-grade": (language) => seedAssignAndGrade(language),
  "make-a-quiz": (language) => seedMakeAQuiz(language),
  "give-points": (language) => seedGivePoints(language),
  "subject-tools": (language) => seedSubjectTools(language),
  "grades-and-reports": (language) => seedGradesAndReports(language),
};

export { sampleStudents, seedFirstSubject } from "./seeds/firstSubject";

/** Lists every stored store must have. */
const LIST_KEYS = [
  "members",
  "classrooms",
  "students",
  "subjects",
  "studentOnSubjects",
  "teacherOnSubjects",
  "scoreOnSubjects",
  "attendanceTables",
  "grades",
] as const;

/** Lists added later: a store without one gets []; one that has it must hold records with ids. */
const OPTIONAL_LIST_KEYS = [
  "attendanceRows",
  "attendances",
  "assignments",
  "fileOnAssignments",
  "studentOnAssignments",
  "fileOnStudentOnAssignments",
  "commentOnAssignments",
  "scoreOnStudents",
  "quizQuestions",
  "quizRuns",
] as const satisfies readonly (keyof DemoStore)[];

/** The empty lists every store starts with; seeds spread this in. */
export function emptyTopicLists(): Pick<
  DemoStore,
  (typeof OPTIONAL_LIST_KEYS)[number] | "seenGuides"
> {
  return {
    attendanceRows: [],
    attendances: [],
    assignments: [],
    fileOnAssignments: [],
    studentOnAssignments: [],
    fileOnStudentOnAssignments: [],
    commentOnAssignments: [],
    scoreOnStudents: [],
    quizQuestions: [],
    quizRuns: [],
    seenGuides: [],
  };
}

// Serialized stores that could not be written to localStorage.
const memory = new Map<DemoTopicId, string>();
let persistent = true;
const listeners = new Set<() => void>();

const storageKey = (topic: DemoTopicId) => `demo:${topic}`;

function browserStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    // The getter itself throws when the browser blocks storage.
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function tabStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage ?? null;
  } catch {
    return null;
  }
}

/** The copy kept in sessionStorage after a failed localStorage write. */
function readTabCopy(topic: DemoTopicId): string | null {
  try {
    return tabStorage()?.getItem(storageKey(topic)) ?? null;
  } catch {
    return null;
  }
}

function writeTabCopy(topic: DemoTopicId, raw: string | null): void {
  try {
    const storage = tabStorage();
    if (raw === null) storage?.removeItem(storageKey(topic));
    else storage?.setItem(storageKey(topic), raw);
  } catch {
    // no copy: the store lasts for this page load only
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasId(value: unknown): boolean {
  return isRecord(value) && typeof value.id === "string";
}

/** The stored text as a usable store for `topic`, or null when it is outdated or damaged. */
function parseStore(raw: string, topic: DemoTopicId): DemoStore | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;
  if (value.version !== DEMO_STORE_VERSION) return null;
  if (value.topic !== topic) return null;
  if (value.language !== "en" && value.language !== "th") return null;
  const { user, school, members } = value;
  if (!isRecord(user) || typeof user.id !== "string") return null;
  if (!hasId(school)) return null;
  for (const key of LIST_KEYS) {
    const list = value[key];
    if (!Array.isArray(list) || !list.every(hasId)) return null;
  }
  for (const key of OPTIONAL_LIST_KEYS) {
    const list = value[key];
    if (list === undefined) value[key] = [];
    else if (!Array.isArray(list) || !list.every(hasId)) return null;
  }
  const seen = value.seenGuides;
  if (!Array.isArray(seen) || !seen.every((name) => typeof name === "string")) {
    value.seenGuides = [];
  }
  // The shell cannot render a school the demo teacher is not a member of.
  const isMember = (members as unknown[]).some(
    (member) => isRecord(member) && member.userId === user.id,
  );
  if (!isMember) return null;
  if (value.retiredIds !== undefined) {
    const retired = value.retiredIds;
    if (!Array.isArray(retired) || !retired.every((id) => typeof id === "string")) {
      delete value.retiredIds;
    }
  }
  return value as unknown as DemoStore;
}

/** Reads without seeding. A storage read failure marks the store as not persistent. */
function readStore(topic: DemoTopicId): DemoStore | null {
  const kept = memory.get(topic);
  if (kept !== undefined) {
    // Newer than whatever localStorage still holds: the last write failed.
    return parseStore(kept, topic);
  }
  // Left by an earlier page load of this tab whose localStorage write failed:
  // also newer than localStorage.
  const copy = readTabCopy(topic);
  if (copy !== null) {
    const fromCopy = parseStore(copy, topic);
    if (fromCopy) {
      persistent = false;
      return fromCopy;
    }
  }
  const storage = browserStorage();
  if (!storage) {
    persistent = false;
    return null;
  }
  let raw: string | null;
  try {
    raw = storage.getItem(storageKey(topic));
  } catch {
    persistent = false;
    return null;
  }
  return raw === null ? null : parseStore(raw, topic);
}

function writeStore(store: DemoStore): void {
  const raw = JSON.stringify(store);
  try {
    const storage = browserStorage();
    if (!storage) throw new Error("localStorage is not available");
    storage.setItem(storageKey(store.topic), raw);
    memory.delete(store.topic);
    // An in-memory stand-in took the write but loses it with the page.
    const kept = !isMemoryStorage(storage);
    writeTabCopy(store.topic, kept ? null : raw);
    persistent = kept;
  } catch {
    memory.set(store.topic, raw);
    writeTabCopy(store.topic, raw);
    persistent = false;
  }
}

// Mirrors detectInitialLanguage in react-query/language.ts (demo language,
// then the saved preference, then the browser), so sample names match the
// language the screens are shown in. Read-only.
function seedLanguage(): "en" | "th" {
  const demoLanguage = getDemoLanguage();
  if (demoLanguage) return demoLanguage;
  if (typeof window === "undefined") return "en";
  try {
    const saved = browserStorage()?.getItem("language");
    if (saved === "en" || saved === "th") return saved;
  } catch {
    // fall through to the browser language
  }
  try {
    const browser = (window.navigator?.language ?? "").toLowerCase();
    return browser.startsWith("th") ? "th" : "en";
  } catch {
    return "en";
  }
}

function notify(): void {
  for (const listener of Array.from(listeners)) {
    try {
      listener();
    } catch (error) {
      // One broken listener must not undo a save or silence the others.
      console.error("[demo] store listener failed", error);
    }
  }
}

/**
 * The topic's store. Seeds (and keeps) a fresh one when nothing usable is
 * stored: absent, older version, damaged JSON or wrong shape.
 */
export function loadDemoStore(topic: DemoTopicId): DemoStore {
  const stored = readStore(topic);
  if (stored) return stored;
  const seeded = SEEDS[topic](seedLanguage());
  // Kept quietly: a first load is not a change subscribers need to hear about.
  writeStore(seeded);
  return seeded;
}

/** The topic's store as it is kept now, or null when there is none. Never seeds. */
export function peekDemoStore(topic: DemoTopicId): DemoStore | null {
  return readStore(topic);
}

/** Keeps the store (localStorage, or memory when that fails) and tells subscribers. Never throws. */
export function saveDemoStore(store: DemoStore): void {
  writeStore(store);
  notify();
}

/** Start over: replaces the topic's store with a fresh seed in the same language. */
export function resetDemoStore(topic: DemoTopicId): DemoStore {
  const previous = readStore(topic);
  const language = getDemoLanguage() ?? previous?.language ?? seedLanguage();
  const seeded = SEEDS[topic](language);
  if (previous) {
    retireDemoIds(seeded, [
      ...(previous.retiredIds ?? []),
      previous.school.id,
      ...previous.classrooms.map((classroom) => classroom.id),
      ...previous.subjects.map((subject) => subject.id),
    ]);
  }
  saveDemoStore(seeded);
  return seeded;
}

/** Calls `listener` after every save or reset. Returns the unsubscribe function. */
export function subscribeDemoStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** False once localStorage could not be read or written: progress lasts only for this page load. */
export function isDemoStorePersistent(): boolean {
  // An in-memory stand-in (demo/storageShim.ts) accepts writes but keeps
  // nothing beyond this page.
  if (isMemoryStorage(browserStorage())) return false;
  return persistent;
}
