import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { Grade, StudentOnSubject, Subject } from "../../interfaces";
import type { ResponseGetOverviewAssignmentService } from "../../services/assignments";
import type { ResponseGetGradeSummaryOnClassroomService } from "../../services/class";
import type { ResponseGetStudentOnSubjectReportService } from "../../services/student-on-subjects";
import { calculateStudentTotals } from "../../utils/calculateStudentTotals";
import { DemoRoute, guideProgress, markGuideSeen } from "../guide";
import { enterDemo } from "../mode";
import { readySubjectOf } from "../seeds/readySubject";
import { seedGradesAndReports } from "../seeds/grades-and-reports";
import { DEMO_UNAVAILABLE_MESSAGE, handleDemoRequest } from "../server/router";
import { DemoStore, loadDemoStore, resetDemoStore, saveDemoStore } from "../store";
import {
  GRADE_SETTING_FORM,
  STUDENT_REPORT,
  hasChangedGradeRanges,
} from "./grades-and-reports";
import { getTopic } from "./index";

const topic = getTopic("grades-and-reports");
const HEX = /^[0-9a-f]{24}$/;
const OTHER_ID = "0123456789abcdef01234567";

// ---- In-memory browser storage, as in demo/server/readOnly.test.ts ----------

type Globals = { window?: unknown; localStorage?: unknown; sessionStorage?: unknown };
const globals = globalThis as unknown as Globals;

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

beforeEach(() => {
  const local = memoryStorage();
  const session = memoryStorage();
  globals.window = { localStorage: local, sessionStorage: session, navigator: { language: "en-US" } };
  globals.localStorage = local;
  globals.sessionStorage = session;
  enterDemo("grades-and-reports", "en");
  resetDemoStore("grades-and-reports");
});

afterEach(() => {
  delete globals.window;
  delete globals.localStorage;
  delete globals.sessionStorage;
});

function call(
  method: "GET" | "PATCH" | "POST" | "DELETE",
  path: string,
  body: unknown = undefined,
  query: Record<string, string> = {},
) {
  return handleDemoRequest({ method, path, query, body });
}

const store = () => loadDemoStore("grades-and-reports");
const ready = () => readySubjectOf(store());

function overviewOf(subjectId: string): ResponseGetOverviewAssignmentService {
  const response = call("GET", `/v1/assignments/subject/${subjectId}/overview`);
  assert.equal(response.status, 200);
  return response.data as ResponseGetOverviewAssignmentService;
}

/** Grades the Grade table shows, by student number, from what the API answers. */
function tableGrades(subjectId: string): Record<string, string> {
  const roster = call("GET", `/v1/student-on-subjects/subject/${subjectId}`)
    .data as StudentOnSubject[];
  const totals = calculateStudentTotals(overviewOf(subjectId), roster);
  return Object.fromEntries(totals.map((t) => [t.student.number, t.grade]));
}

/** The default ranges with grade 4 starting at 85, ids added as GradeSetting sends them. */
function raisedRanges() {
  return [
    { id: "a", min: 85, max: 100, grade: "4" },
    { id: "b", min: 75, max: 84, grade: "3.5" },
    { id: "c", min: 70, max: 74, grade: "3" },
    { id: "d", min: 65, max: 69, grade: "2.5" },
    { id: "e", min: 60, max: 64, grade: "2" },
    { id: "f", min: 55, max: 59, grade: "1.5" },
    { id: "g", min: 50, max: 54, grade: "1" },
    { id: "h", min: 0, max: 49, grade: "0" },
  ];
}

function gradeOf(subjectId: string): Grade {
  const grade = store().grades.find((g) => g.subjectId === subjectId);
  assert.ok(grade);
  return grade;
}

function patchRanges(gradeRangeId: string, gradeRanges: unknown) {
  return call("PATCH", "/v1/grades", { query: { gradeRangeId }, body: { gradeRanges } });
}

const subjectRoute = (subjectId: string, menu?: string): DemoRoute => ({
  pathname: "/subject/[subjectId]",
  query: menu ? { subjectId, menu } : { subjectId },
});
const reportRoute = (subjectId: string, studentOnSubjectId: string): DemoRoute => ({
  pathname: "/subject/[subjectId]/reports/[studentOnSubjectId]",
  query: { subjectId, studentOnSubjectId },
});

const doneIds = (route: DemoRoute) => guideProgress(topic, store(), route).doneIds;

function markSettingSeen() {
  const s = store();
  markGuideSeen(s, GRADE_SETTING_FORM);
  saveDemoStore(s);
}

// ---- Topic and strings ------------------------------------------------------

test("grades-and-reports: registered with its title and steps in both languages", () => {
  assert.equal(topic.id, "grades-and-reports");
  assert.equal(topic.title("en"), "Grades and reports");
  assert.equal(topic.title("th"), "เกรดและรายงานผล");
  assert.ok(topic.steps.length >= 3 && topic.steps.length <= 6);
  assert.deepEqual(
    topic.steps.map((s) => s.id),
    ["open-grade", "open-grade-setting", "change-grade-ranges", "open-report"],
  );
  for (const lang of ["en", "th"] as const) {
    assert.ok(topic.finishTitle(lang).length > 0);
    assert.ok(topic.finishBody(lang).length > 0);
    for (const step of topic.steps) {
      assert.ok(step.title(lang).length > 0, step.id);
      assert.ok(step.body(lang).length > 0, step.id);
    }
  }
  // Thai and English differ for every step.
  for (const step of topic.steps) {
    assert.notEqual(step.title("en"), step.title("th"), step.id);
    assert.notEqual(step.body("en"), step.body("th"), step.id);
  }
});

test("grades-and-reports: the ring targets follow the page", () => {
  const { subject } = ready();
  const [openGrade, openSetting, change, openReport] = topic.steps;
  const target = (step: (typeof topic.steps)[number], route: DemoRoute) =>
    typeof step.target === "function" ? step.target(route) : step.target;
  const students = subjectRoute(subject.id);
  const grade = subjectRoute(subject.id, "Grade");
  assert.equal(target(openGrade, students), "menu-grade");
  assert.equal(target(openGrade, grade), null);
  assert.equal(target(openSetting, students), "menu-grade");
  assert.equal(target(openSetting, grade), "grade-setting");
  assert.equal(target(change, grade), "grade-setting");
  // The rows are gone on the ranking view: then the way back to the table.
  assert.deepEqual(target(openReport, grade), ["grade-report", "segment-table"]);
  assert.equal(target(openReport, subjectRoute(subject.id, "Attendance")), "menu-grade");
  const school: DemoRoute = { pathname: "/school/[schoolId]", query: {} };
  for (const step of topic.steps) assert.equal(target(step, school), null, step.id);
});

// ---- Seed -------------------------------------------------------------------

test("grades-and-reports: the seed is the prepared subject and the topic opens on it", () => {
  for (const lang of ["en", "th"] as const) {
    const seeded = seedGradesAndReports(lang);
    assert.equal(seeded.topic, "grades-and-reports");
    assert.equal(seeded.language, lang);
    const r = readySubjectOf(seeded);
    assert.equal(r.students.length, 10);
    assert.equal(r.studentOnSubjects.length, 10);
    assert.ok(topic.startUrl(seeded).startsWith(`/subject/${r.subject.id}`));
  }
});

test("grades-and-reports: the seed holds marked work, points and attendance", () => {
  for (const lang of ["en", "th"] as const) {
    const seeded = seedGradesAndReports(lang);
    const { subject, studentOnSubjects } = readySubjectOf(seeded);

    assert.equal(seeded.assignments.length, 3);
    for (const a of seeded.assignments) {
      assert.equal(a.subjectId, subject.id);
      assert.equal(a.schoolId, subject.schoolId);
      assert.equal(a.status, "Published");
      assert.equal(a.type, "Assignment");
      assert.equal(a.weight, null);
    }
    assert.equal(seeded.assignments.reduce((sum, a) => sum + a.maxScore, 0), 100);
    const titles = seeded.assignments.map((a) => a.title);
    if (lang === "th") assert.ok(titles.every((title) => /[฀-๿]/.test(title)));
    else assert.ok(titles.every((title) => !/[฀-๿]/.test(title)));

    // One marked piece of work per student per assignment.
    assert.equal(seeded.studentOnAssignments.length, 30);
    for (const work of seeded.studentOnAssignments) {
      const assignment = seeded.assignments.find((a) => a.id === work.assignmentId);
      assert.ok(assignment);
      const row = studentOnSubjects.find((s) => s.id === work.studentOnSubjectId);
      assert.ok(row);
      assert.equal(work.studentId, row.studentId);
      assert.equal(work.status, "REVIEWD");
      assert.equal(work.isAssigned, true);
      assert.ok(work.score >= 0 && work.score <= assignment.maxScore);
    }

    // Points: three, and each student's total matches the points they hold.
    assert.equal(seeded.scoreOnStudents.length, 3);
    for (const row of studentOnSubjects) {
      const sum = seeded.scoreOnStudents
        .filter((p) => p.studentOnSubjectId === row.id)
        .reduce((total, p) => total + p.score, 0);
      assert.equal(row.totalSpeicalScore, sum, row.number);
    }
    for (const point of seeded.scoreOnStudents) {
      assert.ok(seeded.scoreOnSubjects.some((item) => item.id === point.scoreOnSubjectId));
    }

    // Attendance: two checks, one status per student each, from the table's list.
    const table = seeded.attendanceTables.find((t) => t.subjectId === subject.id);
    assert.ok(table);
    assert.equal(seeded.attendanceRows.length, 2);
    assert.equal(seeded.attendances.length, 20);
    const statusTitles = table.statusLists.map((s) => s.title);
    for (const attendance of seeded.attendances) {
      assert.ok(statusTitles.includes(attendance.status));
      assert.ok(seeded.attendanceRows.some((r) => r.id === attendance.attendanceRowId));
    }
    assert.ok(seeded.attendances.some((a) => a.status !== statusTitles[0]));

    // Every id a 24-char hex string.
    for (const list of [
      seeded.assignments,
      seeded.studentOnAssignments,
      seeded.scoreOnStudents,
      seeded.attendanceRows,
      seeded.attendances,
    ]) {
      for (const item of list) assert.match(item.id, HEX);
    }
  }
});

test("grades-and-reports: the seeded grades cover the scale, two of them sit at 80-84", () => {
  const { subject } = ready();
  assert.deepEqual(tableGrades(subject.id), {
    "1": "4",
    "2": "4",
    "3": "4",
    "4": "3.5",
    "5": "3",
    "6": "2.5",
    "7": "2",
    "8": "1.5",
    "9": "1",
    "10": "0",
  });
});

test("grades-and-reports: nothing is done on a fresh seed", () => {
  const s = seedGradesAndReports("en");
  const progress = guideProgress(topic, s, subjectRoute(s.subjects[0].id));
  assert.equal(progress.doneCount, 0);
  assert.equal(progress.finished, false);
  assert.equal(progress.currentStep?.id, topic.steps[0].id);
});

// ---- Handlers: reads ----------------------------------------------------------

test("overview: three assignments with every student's mark, and the points", () => {
  const { subject } = ready();
  const data = overviewOf(subject.id);
  assert.equal(data.grade?.subjectId, subject.id);
  assert.equal(data.assignments.length, 3);
  for (const entry of data.assignments) {
    assert.equal(entry.students.length, 10);
    for (const work of entry.students) {
      // Only what the server selects: no answer body, no names it leaves out.
      assert.deepEqual(Object.keys(work).sort(), [
        "assignmentId",
        "firstName",
        "id",
        "isAssigned",
        "lastName",
        "number",
        "photo",
        "score",
        "status",
        "studentId",
        "studentOnSubjectId",
      ]);
    }
  }
  assert.equal(data.scoreOnSubjects.length, 8);
  assert.equal(
    data.scoreOnSubjects.reduce((n, s) => n + s.students.length, 0),
    3,
  );
});

test("overview: drafts, materials and deleted work are left out; unknown subject is 404", () => {
  const s = store();
  const { subject } = readySubjectOf(s);
  const [first, second, third] = s.assignments;
  first.status = "Draft";
  second.type = "Material";
  (third as typeof third & { isDeleted: boolean }).isDeleted = true;
  saveDemoStore(s);
  assert.deepEqual(overviewOf(subject.id).assignments, []);
  const response = call("GET", `/v1/assignments/subject/${OTHER_ID}/overview`);
  assert.equal(response.status, 404);
  assert.equal((response.data as { message: string }).message, "Subject Not Found");
});

test("report: the student's marks, points, grade and attendance, as the server builds it", () => {
  const { studentOnSubjects } = ready();
  const first = studentOnSubjects[0];
  const response = call("GET", `/v1/student-on-subjects/${first.id}/report`);
  assert.equal(response.status, 200);
  const report = response.data as ResponseGetStudentOnSubjectReportService;
  assert.equal(report.studentInfo.name, `${first.title}${first.firstName} ${first.lastName}`);
  // 28 + 27 + 36 from the assignments, plus one bonus point.
  assert.equal(report.academicPerformance.overallScore, 92);
  assert.equal(report.academicPerformance.overallGrade, "4");
  assert.equal(report.academicPerformance.maxScore as unknown, 100);
  const items = report.academicPerformance.assessments.map((a) => a.item);
  assert.equal(items.length, 4);
  assert.ok(items[3].startsWith("SPEICAL: "));
  assert.deepEqual(
    report.academicPerformance.assessments.slice(0, 3).map((a) => [a.score, a.maxScore]),
    [
      [28, "30.00"],
      [27, "30.00"],
      [36, "40.00"],
    ],
  );
  assert.equal(report.attendance.totalHours, 2);
  assert.deepEqual(report.attendance.summary.map((s) => s.value), [2]);

  // Student 8 was absent once: two statuses.
  const eighth = studentOnSubjects[7];
  const absent = call("GET", `/v1/student-on-subjects/${eighth.id}/report`)
    .data as ResponseGetStudentOnSubjectReportService;
  assert.equal(absent.attendance.summary.length, 2);
  assert.equal(absent.academicPerformance.overallGrade, "1.5");

  assert.equal(call("GET", `/v1/student-on-subjects/${OTHER_ID}/report`).status, 404);
});

test("report: follows changed grade ranges", () => {
  const { subject, studentOnSubjects } = ready();
  assert.equal(patchRanges(gradeOf(subject.id).id, raisedRanges()).status, 200);
  const report = call("GET", `/v1/student-on-subjects/${studentOnSubjects[1].id}/report`)
    .data as ResponseGetStudentOnSubjectReportService;
  assert.equal(report.academicPerformance.overallScore, 84);
  assert.equal(report.academicPerformance.overallGrade, "3.5");
});

test("classroom grade summary: assignment totals per student", () => {
  const { classroom, subject } = ready();
  const data = call("GET", `/v1/classes/${classroom.id}/grade-summary`, undefined, {
    educationYear: subject.educationYear,
  }).data as ResponseGetGradeSummaryOnClassroomService;
  assert.equal(data.length, 1);
  assert.equal(data[0].id, subject.id);
  assert.equal(data[0].students.length, 10);
  const totals = data[0].students.map((s) => s.totalScore).sort((a, b) => b - a);
  assert.deepEqual(totals, [91, 84, 81, 76, 72, 68, 62, 57, 52, 45]);
  const otherYear = call("GET", `/v1/classes/${classroom.id}/grade-summary`, undefined, {
    educationYear: "2/1999",
  }).data as unknown[];
  assert.deepEqual(otherYear, []);
  assert.equal(call("GET", `/v1/classes/${OTHER_ID}/grade-summary`).status, 404);
});

// ---- Handlers: grade ranges ---------------------------------------------------

test("update grade ranges: saved in order without the client's ids, and the table follows", () => {
  const { subject } = ready();
  const grade = gradeOf(subject.id);
  const response = patchRanges(grade.id, raisedRanges());
  assert.equal(response.status, 200);
  const saved = response.data as Grade;
  assert.equal(saved.id, grade.id);
  assert.equal(saved.subjectId, subject.id);
  // Stored sorted by min, as validateGradeRanges leaves them on the server.
  assert.deepEqual(saved.gradeRules[0], { min: 0, max: 49, grade: "0" });
  assert.deepEqual(saved.gradeRules[7], { min: 85, max: 100, grade: "4" });
  assert.deepEqual(gradeOf(subject.id).gradeRules, saved.gradeRules);
  assert.deepEqual(overviewOf(subject.id).grade?.gradeRules, saved.gradeRules);

  const grades = tableGrades(subject.id);
  assert.equal(grades["1"], "4");
  assert.equal(grades["2"], "3.5");
  assert.equal(grades["3"], "3.5");
});

test("update grade ranges: the server's checks, and nothing is kept on an error", () => {
  const { subject } = ready();
  const grade = gradeOf(subject.id);
  const before = JSON.stringify(gradeOf(subject.id).gradeRules);
  const message = (r: ReturnType<typeof call>) => (r.data as { message: unknown }).message;

  // Grade 4 moved to 85 without closing the gap below it.
  const gap = raisedRanges();
  gap[1].max = 79;
  let r = patchRanges(grade.id, gap);
  assert.equal(r.status, 400);
  assert.equal(message(r), "Gap detected between 3.5 (75-79) and 4 (85-100)");

  const overlap = raisedRanges();
  overlap[0].min = 80;
  r = patchRanges(grade.id, overlap);
  assert.equal(r.status, 400);
  assert.match(String(message(r)), /^Overlapping ranges detected/);

  const inverted = raisedRanges();
  inverted[7] = { id: "h", min: 49, max: 0, grade: "0" };
  r = patchRanges(grade.id, inverted);
  assert.equal(r.status, 400);
  assert.match(String(message(r)), /^Invalid range/);

  r = patchRanges(grade.id, raisedRanges().slice(0, 7));
  assert.equal(r.status, 400);
  assert.equal(message(r), "The first grade range must start at 0");

  r = patchRanges(grade.id, raisedRanges().slice(1));
  assert.equal(r.status, 400);
  assert.equal(message(r), "The last grade range must end at 100");

  // DTO checks answer class-validator's list of messages.
  r = patchRanges(grade.id, [{ min: 0, max: 100, grade: "A" }]);
  assert.equal(r.status, 400);
  assert.deepEqual(message(r), ["body.gradeRanges must contain at least 2 elements"]);
  const blank = raisedRanges();
  blank[0].grade = "";
  r = patchRanges(grade.id, blank);
  assert.deepEqual(message(r), ["body.gradeRanges.0.grade should not be empty"]);
  r = patchRanges("not-an-id", raisedRanges());
  assert.deepEqual(message(r), ["query.gradeRangeId must be a mongodb id"]);

  assert.equal(JSON.stringify(gradeOf(subject.id).gradeRules), before);

  r = patchRanges(OTHER_ID, raisedRanges());
  assert.equal(r.status, 404);
  assert.equal(message(r), "GradeRangeId is invaild");
});

test("grade ranges of an archived subject are read-only", () => {
  const s = store();
  const subject = readySubjectOf(s).subject;
  subject.isAchieved = true;
  saveDemoStore(s);
  const r = patchRanges(gradeOf(subject.id).id, raisedRanges());
  assert.equal(r.status, 403);
  assert.equal((r.data as { message: string }).message, "Subject is archived. It is read-only.");
  assert.equal(hasChangedGradeRanges(store()), false);
});

test("create grade ranges: for a subject without any, once", () => {
  const s = store();
  const { subject } = readySubjectOf(s);
  s.grades = [];
  saveDemoStore(s);
  assert.equal(overviewOf(subject.id).grade, null);

  const r = call("POST", "/v1/grades", { subjectId: subject.id, gradeRanges: raisedRanges() });
  assert.equal(r.status, 201);
  const made = r.data as Grade;
  assert.match(made.id, HEX);
  assert.equal(made.subjectId, subject.id);
  assert.equal(made.schoolId, subject.schoolId);
  assert.deepEqual(made.gradeRules.map((g) => g.min), [0, 50, 55, 60, 65, 70, 75, 85]);
  assert.deepEqual(overviewOf(subject.id).grade?.gradeRules, made.gradeRules);

  // GradeRange.subjectId is unique on the server: a second one fails.
  const again = call("POST", "/v1/grades", { subjectId: subject.id, gradeRanges: raisedRanges() });
  assert.equal(again.status, 500);
  assert.equal(store().grades.length, 1);

  assert.equal(
    call("POST", "/v1/grades", { subjectId: OTHER_ID, gradeRanges: raisedRanges() }).status,
    404,
  );
  assert.equal(
    call("POST", "/v1/grades", { subjectId: "x", gradeRanges: raisedRanges() }).status,
    400,
  );
});

test("routes answer in any topic's store: a subject made in topic 1", () => {
  enterDemo("first-subject", "en");
  resetDemoStore("first-subject");
  const schoolId = loadDemoStore("first-subject").school.id;
  const classroom = call("POST", "/v1/classes", {
    schoolId,
    title: "Room A",
    level: "Grade 1",
    description: "",
  }).data as { id: string };
  call("POST", "/v1/students", {
    title: "Ms.",
    firstName: "Anna",
    lastName: "Lee",
    number: "1",
    classId: classroom.id,
  });
  const subject = call("POST", "/v1/subjects", {
    schoolId,
    classId: classroom.id,
    title: "Math",
    educationYear: "1/2026",
    description: "",
  }).data as Subject;
  const overview = overviewOf(subject.id);
  assert.deepEqual(overview.assignments, []);
  const grade = overview.grade;
  assert.ok(grade);
  assert.equal(patchRanges(grade.id, raisedRanges()).status, 200);
  const row = loadDemoStore("first-subject").studentOnSubjects[0];
  const report = call("GET", `/v1/student-on-subjects/${row.id}/report`)
    .data as ResponseGetStudentOnSubjectReportService;
  assert.equal(report.academicPerformance.overallScore, 0);
  assert.equal(report.academicPerformance.overallGrade, "0");
});

test("Excel export and the share link stay unavailable", () => {
  const { subject } = ready();
  const attempts: [Parameters<typeof call>[0], string][] = [
    ["GET", `/v1/assignments/export-excel/?subjectId=${subject.id}`],
    ["POST", `/v1/subjects/${subject.id}/public-progress`],
    ["PATCH", `/v1/subjects/${subject.id}/public-progress`],
    ["DELETE", `/v1/subjects/${subject.id}/public-progress`],
  ];
  for (const [method, path] of attempts) {
    const r = call(method, path, {});
    assert.equal(r.status, 501, `${method} ${path}`);
    assert.equal((r.data as { message: string }).message, DEMO_UNAVAILABLE_MESSAGE);
  }
});

// ---- Steps ------------------------------------------------------------------

test("step open-grade: done on the Grade menu, not on another tab", () => {
  const { subject } = ready();
  assert.deepEqual(doneIds(subjectRoute(subject.id)), []);
  assert.deepEqual(doneIds(subjectRoute(subject.id, "Attendance")), []);
  assert.deepEqual(doneIds(subjectRoute(subject.id, "Grade")), ["open-grade"]);
  // A Grade URL of a subject the demo does not have does not count.
  assert.deepEqual(doneIds(subjectRoute(OTHER_ID, "Grade")), []);
});

test("step open-grade-setting: done once the settings popup has been on screen, kept after leaving", () => {
  const { subject } = ready();
  markSettingSeen();
  assert.deepEqual(doneIds(subjectRoute(subject.id, "Grade")), ["open-grade", "open-grade-setting"]);
  assert.deepEqual(doneIds(subjectRoute(subject.id)), ["open-grade-setting"]);
});

test("step change-grade-ranges: done by saved ranges that differ from the defaults", () => {
  const { subject } = ready();
  const grade = gradeOf(subject.id);
  // Saving the defaults again changes nothing that counts.
  const defaults = grade.gradeRules.map((g) => ({ ...g }));
  assert.equal(patchRanges(grade.id, defaults).status, 200);
  assert.equal(hasChangedGradeRanges(store()), false);

  assert.equal(patchRanges(grade.id, raisedRanges()).status, 200);
  assert.equal(hasChangedGradeRanges(store()), true);
  // Out of order: no popup seen yet. The Grade-menu step counts from the change.
  assert.deepEqual(doneIds(subjectRoute(subject.id)), ["open-grade", "change-grade-ranges"]);
  const progress = guideProgress(topic, store(), subjectRoute(subject.id));
  assert.equal(progress.currentStep?.id, "open-grade-setting");

  // Back to the defaults: un-ticks.
  assert.equal(patchRanges(grade.id, defaults).status, 200);
  assert.deepEqual(doneIds(subjectRoute(subject.id)), []);
});

test("step open-report: done once a report has been on screen, in every tab", () => {
  const { subject, studentOnSubjects } = ready();
  const step = topic.steps.find((candidate) => candidate.id === "open-report");
  assert.ok(step && step.kind === "seen");
  assert.equal(step.seen, STUDENT_REPORT);

  // Being on a report URL is not enough: the report has to load (a student
  // the demo does not have gives "Report not found", without the name).
  const report = reportRoute(subject.id, studentOnSubjects[4].id);
  assert.deepEqual(doneIds(report), []);
  assert.deepEqual(doneIds(reportRoute(subject.id, OTHER_ID)), []);

  markSettingSeen();
  assert.equal(patchRanges(gradeOf(subject.id).id, raisedRanges()).status, 200);
  const grade = subjectRoute(subject.id, "Grade");
  assert.equal(guideProgress(topic, store(), grade).currentStep?.id, "open-report");

  // The report opens in a tab of its own, whose guide records it in the store.
  const s = store();
  assert.equal(markGuideSeen(s, STUDENT_REPORT), true);
  saveDemoStore(s);
  for (const route of [report, grade]) {
    const progress = guideProgress(topic, store(), route);
    assert.deepEqual(progress.doneIds, [
      "open-grade",
      "open-grade-setting",
      "change-grade-ranges",
      "open-report",
    ]);
    // The tab left on the Grade menu finishes as well.
    assert.equal(progress.finished, true);
  }
});

test("steps after deleting the subject: the data steps un-tick, nothing throws", () => {
  const { subject, studentOnSubjects } = ready();
  markSettingSeen();
  assert.equal(patchRanges(gradeOf(subject.id).id, raisedRanges()).status, 200);
  assert.equal(call("DELETE", `/v1/subjects/${subject.id}`).status, 200);
  const after: DemoStore = store();
  assert.equal(after.subjects.length, 0);
  assert.equal(hasChangedGradeRanges(after), false);
  const progress = guideProgress(topic, after, reportRoute(subject.id, studentOnSubjects[0].id));
  // Only the seen step stays: it records what the visitor has looked at.
  assert.deepEqual(progress.doneIds, ["open-grade-setting"]);
  assert.equal(progress.currentStep?.id, "open-grade");
  assert.equal(topic.startUrl(after), `/school/${after.school.id}`);
  // The reads answer like the server for a subject that is gone.
  assert.equal(call("GET", `/v1/assignments/subject/${subject.id}/overview`).status, 404);
  assert.equal(
    call("GET", `/v1/student-on-subjects/${studentOnSubjects[0].id}/report`).status,
    404,
  );
});

test("Start over: a fresh sample with nothing done", () => {
  const { subject } = ready();
  markSettingSeen();
  assert.equal(patchRanges(gradeOf(subject.id).id, raisedRanges()).status, 200);
  const fresh = resetDemoStore("grades-and-reports");
  assert.notEqual(fresh.subjects[0].id, subject.id);
  assert.deepEqual(fresh.seenGuides, []);
  const progress = guideProgress(topic, fresh, subjectRoute(fresh.subjects[0].id, "Grade"));
  assert.deepEqual(progress.doneIds, ["open-grade"]);
  assert.equal(hasChangedGradeRanges(fresh), false);
});

// ---- Shared delete handlers clean up every topic's records ------------------

test("deleting a student removes their points, attendance and work", () => {
  const { students } = ready();
  const target = students[0];
  assert.equal(call("DELETE", `/v1/students/${target.id}`).status, 200);
  const after = store();
  assert.equal(after.scoreOnStudents.some((p) => p.studentId === target.id), false);
  assert.equal(after.attendances.some((a) => a.studentId === target.id), false);
  assert.equal(after.studentOnAssignments.some((w) => w.studentId === target.id), false);
  // Everyone else keeps theirs.
  assert.equal(after.attendances.length, 18);
  assert.equal(after.studentOnAssignments.length, 27);
});

test("deleting the subject removes every record kept for it", () => {
  const { subject } = ready();
  assert.equal(call("DELETE", `/v1/subjects/${subject.id}`).status, 200);
  const after = store();
  for (const key of [
    "attendanceRows",
    "attendances",
    "assignments",
    "studentOnAssignments",
    "scoreOnStudents",
  ] as const) {
    assert.deepEqual(after[key], [], key);
  }
});
