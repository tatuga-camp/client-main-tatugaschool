import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { Classroom, ScoreOnSubject, Student, Subject } from "../../interfaces";
import type { ResponseGetOverviewAssignmentService } from "../../services/assignments";
import { enterDemo } from "../mode";
import {
  DemoAttendanceTable,
  loadDemoStore,
  resetDemoStore,
  saveDemoStore,
} from "../store";
import { DEMO_UNAVAILABLE_MESSAGE, handleDemoRequest } from "./router";

type Globals = {
  window?: unknown;
  localStorage?: unknown;
  sessionStorage?: unknown;
};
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
  globals.window = {
    localStorage: local,
    sessionStorage: session,
    navigator: { language: "en-US" },
  };
  globals.localStorage = local;
  globals.sessionStorage = session;
  enterDemo("first-subject", "en");
  resetDemoStore("first-subject");
});

afterEach(() => {
  delete globals.window;
  delete globals.localStorage;
  delete globals.sessionStorage;
});

function call(
  method: "GET" | "PATCH" | "POST" | "DELETE",
  path: string,
  query: Record<string, string> = {},
  body: unknown = undefined,
) {
  return handleDemoRequest({ method, path, query, body });
}

function populate() {
  const schoolId = loadDemoStore("first-subject").school.id;
  const classroom = call("POST", "/v1/classes", {}, {
    schoolId,
    title: "Room 1",
    level: "Grade 1",
    description: "",
  }).data as Classroom;
  const student = call("POST", "/v1/students", {}, {
    title: "Ms.",
    firstName: "Anna",
    lastName: "Lee",
    number: "1",
    classId: classroom.id,
  }).data as Student;
  const subject = call("POST", "/v1/subjects", {}, {
    schoolId,
    classId: classroom.id,
    title: "Math",
    educationYear: "1/2026",
    description: "",
  }).data as Subject;
  const studentOnSubjectId =
    loadDemoStore("first-subject").studentOnSubjects[0].id;
  const attendanceTableId =
    loadDemoStore("first-subject").attendanceTables[0].id;
  return {
    schoolId,
    attendanceTableId,
    classId: classroom.id,
    studentId: student.id,
    subjectId: subject.id,
    studentOnSubjectId,
  };
}

// Every read the off-path menus and tools make. A removed handler fails here.
function readPaths(ids: ReturnType<typeof populate>): string[] {
  return [
    `/v1/schools/${ids.schoolId}/analytics`,
    `/v1/schools/${ids.schoolId}/analytics/students/${ids.studentId}`,
    "/v1/teaching-materials/count",
    "/v1/teaching-materials",
    "/v1/subscriptions/products",
    `/v1/classes/${ids.classId}/grade-summary`,
    `/v1/student-on-subjects/student/${ids.studentId}`,
    `/v1/student-on-subjects/${ids.studentOnSubjectId}/report`,
    `/v1/score-on-students/studentOnSubject/${ids.studentOnSubjectId}`,
    `/v1/student-on-assignments/student/${ids.studentId}`,
    "/v1/score-on-students/subject",
    `/v1/score-on-subjects/subject/${ids.subjectId}`,
    `/v1/announcements/subject/${ids.subjectId}/teacher`,
    `/v1/assignments/subject/${ids.subjectId}`,
    `/v1/assignments/subject/${ids.subjectId}/overview`,
    `/v1/attendance-tables/subject/${ids.subjectId}`,
    `/v1/attendance-rows/attendance-table/${ids.attendanceTableId}`,
    `/v1/group-on-subjects/subject/${ids.subjectId}`,
    `/v1/rubrics/subject/${ids.subjectId}`,
    `/v1/word-cloud-sets/subject/${ids.subjectId}`,
    `/v1/word-clouds/subject/${ids.subjectId}`,
  ];
}

test("every off-path read answers 200 on the seed store", () => {
  const ids = populate();
  for (const path of readPaths(ids)) {
    const response = call("GET", path, { educationYear: "1/2026" });
    assert.equal(response.status, 200, path);
  }
});

test("empty shapes", () => {
  const ids = populate();
  assert.equal(call("GET", "/v1/teaching-materials/count").data, 0);
  assert.deepEqual(call("GET", "/v1/teaching-materials").data, []);
  assert.deepEqual(
    call("GET", `/v1/assignments/subject/${ids.subjectId}`).data,
    [],
  );
  assert.deepEqual(
    call(
      "GET",
      `/v1/attendance-rows/attendance-table/${ids.attendanceTableId}`,
    ).data,
    [],
  );
  const analytics = call("GET", `/v1/schools/${ids.schoolId}/analytics`, {
    educationYear: "1/2026",
  }).data as { summary: { totalStudents: number }; educationYear: string };
  assert.equal(analytics.summary.totalStudents, 1);
  assert.equal(analytics.educationYear, "1/2026");
  const summary = call("GET", `/v1/classes/${ids.classId}/grade-summary`)
    .data as { id: string; students: unknown[] }[];
  assert.equal(summary.length, 1);
  assert.equal(summary[0].id, ids.subjectId);
  assert.deepEqual(summary[0].students, []);
});

test("career suggestion: a student with no skill data, as the server says it", () => {
  const ids = populate();
  // Its own test: this read is answered with a 400 the screen knows.
  const response = call("GET", `/v1/careers/suggest/${ids.studentId}`);
  assert.equal(response.status, 400);
  assert.equal(
    (response.data as { message: string }).message,
    "Data is not enough to give a suggestion",
  );
  assert.equal(
    call("GET", "/v1/careers/suggest/0123456789abcdef01234567").status,
    404,
  );
});

test("a new subject shows the server defaults: points, attendance, grade rules", () => {
  const ids = populate();
  // The demo school is in Thailand, so the Thai sets apply.
  const scores = call("GET", `/v1/score-on-subjects/subject/${ids.subjectId}`)
    .data as ScoreOnSubject[];
  assert.equal(scores.length, 8);
  assert.equal(scores[2].title, "มีวินัย");
  assert.ok(scores.every((s) => s.subjectId === ids.subjectId && s.score === 1));

  const tables = call("GET", `/v1/attendance-tables/subject/${ids.subjectId}`)
    .data as DemoAttendanceTable[];
  // "Grade 1" is not a primary level name, so no tracking tables.
  assert.deepEqual(
    tables.map((t) => t.title),
    ["ตารางเข้าเรียน"],
  );
  assert.deepEqual(
    tables[0].statusLists.map((s) => [s.title, s.value]),
    [
      ["มาเรียน", 1],
      ["มาสาย", 1],
      ["ลาป่วย", 1],
      ["ขาดเรียน", -1],
      ["วันหยุด", 1],
    ],
  );
  assert.ok(
    tables[0].statusLists.every((s) => s.attendanceTableId === tables[0].id),
  );

  const overview = call(
    "GET",
    `/v1/assignments/subject/${ids.subjectId}/overview`,
  ).data as ResponseGetOverviewAssignmentService;
  assert.equal(overview.grade?.subjectId, ids.subjectId);
  assert.equal(overview.grade?.gradeRules.length, 8);
  assert.deepEqual(overview.grade?.gradeRules[0], {
    min: 80,
    max: 100,
    grade: "4",
  });
  assert.deepEqual(overview.assignments, []);
  assert.deepEqual(
    overview.scoreOnSubjects.map((s) => s.scoreOnSubject.id),
    scores.map((s) => s.id),
  );
  assert.ok(overview.scoreOnSubjects.every((s) => s.students.length === 0));
});

test("defaults follow the country and the class level, and go with the subject", () => {
  const store = loadDemoStore("first-subject");
  store.school.country = "Japan";
  saveDemoStore(store);
  const schoolId = store.school.id;
  const make = (level: string, title: string) => {
    const classroom = call("POST", "/v1/classes", {}, {
      schoolId,
      title: "Room",
      level,
      description: "",
    }).data as Classroom;
    return call("POST", "/v1/subjects", {}, {
      schoolId,
      classId: classroom.id,
      title,
      educationYear: "1/2026",
      description: "",
    }).data as Subject;
  };
  const art = make("Primary 2", "Art");
  const artScores = call("GET", `/v1/score-on-subjects/subject/${art.id}`)
    .data as ScoreOnSubject[];
  assert.deepEqual(
    artScores.map((s) => [s.title, s.score]),
    [
      ["Good Job", 1],
      ["Well Done", 1],
      ["Keep It Up", 1],
      ["Excellent", 1],
      ["Needs Improvement", -1],
    ],
  );
  const artTables = call("GET", `/v1/attendance-tables/subject/${art.id}`)
    .data as DemoAttendanceTable[];
  assert.equal(artTables.length, 4);
  assert.equal(artTables[0].title, "Default");
  assert.equal(artTables[0].description, "Attendance table for Art");
  assert.equal(artTables[3].statusLists.length, 6);

  const music = make("Grade 9", "Music");
  assert.equal(call("DELETE", `/v1/subjects/${art.id}`).status, 200);
  const after = loadDemoStore("first-subject");
  assert.ok(after.scoreOnSubjects.every((s) => s.subjectId === music.id));
  assert.ok(after.attendanceTables.every((t) => t.subjectId === music.id));
  assert.deepEqual(
    after.grades.map((g) => g.subjectId),
    [music.id],
  );
  assert.equal(
    call("GET", `/v1/attendance-rows/attendance-table/${artTables[0].id}`)
      .status,
    404,
  );
});

test("student report: store names, empty classwork, scores and attendance", () => {
  const ids = populate();
  const store = loadDemoStore("first-subject");
  const report = call(
    "GET",
    `/v1/student-on-subjects/${ids.studentOnSubjectId}/report`,
  ).data as {
    schoolName: string;
    studentInfo: { name: string; class: string };
    courseInfo: { subject: string; educationYear: string };
    teachers: { homeroom: string; instructor: { name: string }[] };
    attendance: { totalHours: number; summary: unknown[] };
    academicPerformance: { overallScore: number; assessments: unknown[] };
    skillAssessment: { skills: unknown[] };
  };
  assert.equal(report.schoolName, store.school.title);
  assert.equal(report.studentInfo.name, "Ms.Anna Lee");
  assert.equal(report.studentInfo.class, "Grade 1 : Room 1");
  assert.equal(report.courseInfo.subject, "Math");
  assert.equal(report.courseInfo.educationYear, "1/2026");
  const teacher = `${store.user.firstName} ${store.user.lastName}`;
  assert.equal(report.teachers.homeroom, teacher);
  assert.deepEqual(
    report.teachers.instructor.map((t) => t.name),
    [teacher],
  );
  assert.deepEqual(report.attendance.summary, []);
  assert.equal(report.attendance.totalHours, 0);
  assert.equal(report.academicPerformance.overallScore, 0);
  assert.deepEqual(report.academicPerformance.assessments, []);
  assert.deepEqual(report.skillAssessment.skills, []);
  assert.equal(
    call("GET", "/v1/student-on-subjects/0123456789abcdef01234567/report")
      .status,
    404,
  );
});

test("unknown subject, class or school answers like the server", () => {
  const ids = populate();
  const other = "0123456789abcdef01234567";
  assert.equal(call("GET", `/v1/assignments/subject/${other}`).status, 404);
  assert.equal(call("GET", `/v1/classes/${other}/grade-summary`).status, 404);
  assert.equal(call("GET", `/v1/schools/${other}/analytics`).status, 403);
  assert.equal(
    call("GET", `/v1/student-on-subjects/student/${other}`).status,
    404,
  );
  assert.equal(
    call("GET", `/v1/assignments/subject/${ids.subjectId}`).status,
    200,
  );
});

// Writes no topic makes work. Writes a topic owns (assignments, attendance,
// points, grades) are tested in that topic's own tests.
test("writes on off-path pages stay unavailable", () => {
  populate();
  const attempts: [Parameters<typeof call>[0], string][] = [
    ["POST", "/v1/teaching-materials"],
    ["POST", "/v1/subscriptions"],
    ["PATCH", "/v1/schools"],
  ];
  for (const [method, path] of attempts) {
    const response = call(method, path, {}, {});
    assert.equal(response.status, 501, `${method} ${path}`);
    assert.equal(
      (response.data as { message: string }).message,
      DEMO_UNAVAILABLE_MESSAGE,
    );
  }
});
