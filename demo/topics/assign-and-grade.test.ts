import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type {
  Assignment,
  Classroom,
  CommentOnAssignment,
  StudentOnAssignment,
  Subject,
} from "../../interfaces";
import type {
  ResponseGetAssignmentByIdService,
  ResponseGetAssignmentsService,
} from "../../services/assignments";
import type { ResponseGetStudentOnAssignmentsService } from "../../services/student-on-assignment";
import { DemoRoute, guideProgress, markGuideSeen } from "../guide";
import { enterDemo } from "../mode";
import { readySubjectOf } from "../seeds/readySubject";
import { seedAssignAndGrade } from "../seeds/assign-and-grade";
import { DemoStore, loadDemoStore, resetDemoStore, saveDemoStore } from "../store";
import { DEMO_UNAVAILABLE_MESSAGE, handleDemoRequest } from "../server/router";
import { getTopic } from "./index";

const topic = getTopic("assign-and-grade");
const HEX_ID = /^[0-9a-f]{24}$/;
const UNKNOWN_ID = "0123456789abcdef01234567";

// ---- Test harness: an in-memory browser, as demo/server/readOnly.test.ts ---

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

function useBrowser(topicId: "assign-and-grade" | "first-subject" = "assign-and-grade") {
  const local = memoryStorage();
  const session = memoryStorage();
  globals.window = {
    localStorage: local,
    sessionStorage: session,
    navigator: { language: "en-US" },
  };
  globals.localStorage = local;
  globals.sessionStorage = session;
  enterDemo(topicId, "en");
  resetDemoStore(topicId);
}

beforeEach(() => useBrowser());

afterEach(() => {
  delete globals.window;
  delete globals.localStorage;
  delete globals.sessionStorage;
});

type Method = "GET" | "POST" | "PATCH" | "DELETE";

function call(method: Method, path: string, body?: unknown) {
  return handleDemoRequest({ method, path, query: {}, body });
}

function store(): DemoStore {
  return loadDemoStore("assign-and-grade");
}

function prepared() {
  const s = store();
  const ready = readySubjectOf(s);
  const assignment = s.assignments[0];
  const rows = s.studentOnAssignments.filter(
    (row) => row.assignmentId === assignment.id,
  );
  const handedIn = rows.filter((row) =>
    s.fileOnStudentOnAssignments.some(
      (file) => file.studentOnAssignmentId === row.id,
    ),
  );
  return { store: s, ready, assignment, rows, handedIn };
}

function createAssignment(
  overrides: Record<string, unknown> = {},
): { status: number; data: Assignment } {
  const { ready } = prepared();
  const response = call("POST", "/v1/assignments", {
    title: "Lab report",
    description: "<p>Write it up.</p>",
    type: "Assignment",
    status: "Published",
    maxScore: 20,
    beginDate: new Date().toISOString(),
    dueDate: new Date(Date.now() + 86_400_000).toISOString(),
    subjectId: ready.subject.id,
    order: 2,
    ...overrides,
  });
  return response as { status: number; data: Assignment };
}

function rowsOf(assignmentId: string) {
  return call("GET", `/v1/student-on-assignments/assignment/${assignmentId}`)
    .data as ResponseGetStudentOnAssignmentsService;
}

function review(studentOnAssignmentId: string, score: number) {
  return call("PATCH", "/v1/student-on-assignments", {
    query: { studentOnAssignmentId },
    body: { score, status: "REVIEWD", body: null },
  });
}

function errorMessage(response: { data: unknown }): string {
  return String((response.data as { message: string }).message);
}

// ---- Routes as the pages see them --------------------------------------

const subjectRoute = (s: DemoStore, menu?: string): DemoRoute => ({
  pathname: "/subject/[subjectId]",
  query: { subjectId: s.subjects[0]?.id ?? UNKNOWN_ID, ...(menu ? { menu } : {}) },
});

const assignmentRoute = (
  s: DemoStore,
  assignmentId: string,
  menu?: string,
): DemoRoute => ({
  pathname: "/subject/[subjectId]/assignment/[assignmentId]",
  query: {
    subjectId: s.subjects[0]?.id ?? UNKNOWN_ID,
    assignmentId,
    ...(menu ? { menu } : {}),
  },
});

function doneIds(route: (s: DemoStore) => DemoRoute = (s) => subjectRoute(s)) {
  const s = store();
  return guideProgress(topic, s, route(s)).doneIds;
}

// ---- Registration and strings -----------------------------------------

test("assign-and-grade: registered with its title and steps in both languages", () => {
  assert.equal(topic.id, "assign-and-grade");
  assert.equal(topic.title("en"), "Assign and grade work");
  assert.equal(topic.title("th"), "สั่งงานและตรวจงาน");
  assert.ok(topic.steps.length >= 3 && topic.steps.length <= 6);
  for (const lang of ["en", "th"] as const) {
    assert.ok(topic.finishTitle(lang).length > 0);
    assert.ok(topic.finishBody(lang).length > 0);
    for (const step of topic.steps) {
      assert.ok(step.title(lang).length > 0, step.id);
      assert.ok(step.body(lang).length > 0, step.id);
    }
  }
  // Thai and English differ for every step (no untranslated copy).
  for (const step of topic.steps) {
    assert.notEqual(step.title("en"), step.title("th"), step.id);
    assert.notEqual(step.body("en"), step.body("th"), step.id);
  }
});

test("assign-and-grade: the steps, in order", () => {
  assert.deepEqual(
    topic.steps.map((step) => `${step.id}:${step.kind}`),
    [
      "open-classwork:data",
      "create-assignment:data",
      "assign-students:data",
      "open-student-work:data",
      "open-handed-in-work:seen",
      "grade-work:data",
    ],
  );
});

// ---- Seed ---------------------------------------------------------------

test("assign-and-grade: the seed is the prepared subject and the topic opens on it", () => {
  for (const lang of ["en", "th"] as const) {
    const s = seedAssignAndGrade(lang);
    assert.equal(s.topic, "assign-and-grade");
    assert.equal(s.language, lang);
    const ready = readySubjectOf(s);
    assert.equal(ready.students.length, 10);
    assert.equal(ready.studentOnSubjects.length, 10);
    assert.equal(topic.startUrl(s), `/subject/${ready.subject.id}`);
  }
});

test("assign-and-grade seed: one published homework, 3 of 10 handed in as text", () => {
  for (const lang of ["en", "th"] as const) {
    const s = seedAssignAndGrade(lang);
    const ready = readySubjectOf(s);
    assert.equal(s.assignments.length, 1);
    const [homework] = s.assignments;
    assert.equal(
      homework.title,
      lang === "th" ? "การบ้านครั้งที่ 1" : "Homework 1",
    );
    assert.equal(homework.status, "Published");
    assert.equal(homework.type, "Assignment");
    assert.equal(homework.subjectId, ready.subject.id);
    assert.equal(homework.schoolId, s.school.id);
    assert.ok(homework.maxScore > 0);
    assert.ok(homework.dueDate, "has a due date");
    assert.ok(new Date(homework.beginDate).getTime() < Date.now());
    assert.match(homework.id, HEX_ID);

    const rows = s.studentOnAssignments;
    assert.equal(rows.length, 10);
    assert.deepEqual(
      rows.map((row) => row.studentOnSubjectId).sort(),
      ready.studentOnSubjects.map((row) => row.id).sort(),
    );
    for (const row of rows) {
      assert.match(row.id, HEX_ID);
      assert.equal(row.assignmentId, homework.id);
      assert.equal(row.subjectId, ready.subject.id);
      assert.equal(row.isAssigned, true);
      assert.equal(row.score, null, "nobody graded yet");
      const enrolment = ready.studentOnSubjects.find(
        (e) => e.id === row.studentOnSubjectId,
      );
      assert.equal(row.studentId, enrolment?.studentId);
      assert.equal(row.firstName, enrolment?.firstName);
    }
    const submitted = rows.filter((row) => row.status === "SUBMITTED");
    assert.equal(submitted.length, 3);
    assert.equal(rows.filter((row) => row.status === "PENDDING").length, 7);
    for (const row of submitted) assert.ok(row.completedAt);

    assert.equal(s.fileOnStudentOnAssignments.length, 3);
    for (const file of s.fileOnStudentOnAssignments) {
      assert.match(file.id, HEX_ID);
      assert.equal(file.contentType, "TEXT");
      assert.ok(file.body.length > 0);
      assert.ok((file.name ?? "").length > 0);
      assert.equal(file.assignmentId, homework.id);
      assert.ok(submitted.some((row) => row.id === file.studentOnAssignmentId));
    }
    assert.deepEqual(s.fileOnAssignments, []);
    assert.deepEqual(s.commentOnAssignments, []);
    // Text in the visitor's language.
    const thai = /[฀-๿]/;
    const sample = s.fileOnStudentOnAssignments[0].body;
    assert.equal(thai.test(sample), lang === "th");
    assert.equal(thai.test(homework.title), lang === "th");
  }
});

test("assign-and-grade: nothing is done on a fresh seed", () => {
  const s = seedAssignAndGrade("en");
  const progress = guideProgress(topic, s, subjectRoute(s));
  assert.equal(progress.doneCount, 0);
  assert.equal(progress.finished, false);
  assert.equal(progress.currentStep?.id, "open-classwork");
});

// ---- Handlers: assignments --------------------------------------------

test("GET assignments of a subject: the homework with its counts", () => {
  const { ready, assignment } = prepared();
  const response = call("GET", `/v1/assignments/subject/${ready.subject.id}`);
  assert.equal(response.status, 200);
  const list = response.data as ResponseGetAssignmentsService;
  assert.equal(list.length, 1);
  assert.equal(list[0].id, assignment.id);
  assert.equal(list[0].studentAssign, 10);
  assert.equal(list[0].summitNumber, 3);
  assert.equal(list[0].penddingNumber, 7);
  assert.equal(list[0].reviewNumber, 0);
  assert.deepEqual(list[0].files, []);
  assert.deepEqual(list[0].questions, []);
  assert.equal(
    call("GET", `/v1/assignments/subject/${UNKNOWN_ID}`).status,
    404,
  );
});

test("GET one assignment: files and skills; unknown is 404", () => {
  const { assignment } = prepared();
  const response = call("GET", `/v1/assignments/${assignment.id}`);
  assert.equal(response.status, 200);
  const data = response.data as ResponseGetAssignmentByIdService;
  assert.equal(data.id, assignment.id);
  assert.deepEqual(data.files, []);
  assert.deepEqual(data.skills, []);
  assert.equal(call("GET", `/v1/assignments/${UNKNOWN_ID}`).status, 404);
});

test("POST assignment: made for every student, unassigned unless assignAll", () => {
  const { ready } = prepared();
  const response = createAssignment();
  assert.equal(response.status, 201);
  const made = response.data;
  assert.match(made.id, HEX_ID);
  assert.equal(made.title, "Lab report");
  assert.equal(made.maxScore, 20);
  assert.equal(made.status, "Published");
  assert.equal(made.schoolId, ready.subject.schoolId);
  assert.equal(made.allowStudentViewScore, true);
  assert.deepEqual(made.tags, []);
  const rows = rowsOf(made.id);
  assert.equal(rows.length, 10);
  assert.ok(rows.every((row) => !row.isAssigned && row.status === "PENDDING"));
  assert.ok(rows.every((row) => row.score === null && row.files.length === 0));

  const all = createAssignment({ title: "Quiz prep", assignAll: true }).data;
  assert.ok(rowsOf(all.id).every((row) => row.isAssigned));
  const list = call("GET", `/v1/assignments/subject/${ready.subject.id}`)
    .data as ResponseGetAssignmentsService;
  assert.equal(list.length, 3);
  const counted = list.find((a) => a.id === all.id);
  assert.equal(counted?.studentAssign, 10);
  assert.equal(counted?.penddingNumber, 10);
  // Unassigned PENDDING rows are not "no work yet" (submission-counts.ts).
  assert.equal(list.find((a) => a.id === made.id)?.penddingNumber, 0);
});

test("POST assignment: the server's checks", () => {
  const { ready } = prepared();
  const noScore = createAssignment({ maxScore: undefined });
  assert.equal(noScore.status, 400);
  assert.equal(
    errorMessage(noScore),
    "Assign at and max score are required for assignment ",
  );
  assert.equal(createAssignment({ title: "" }).status, 400);
  assert.equal(createAssignment({ status: "Hidden" }).status, 400);
  assert.equal(createAssignment({ beginDate: "not a date" }).status, 400);
  assert.equal(createAssignment({ subjectId: UNKNOWN_ID }).status, 404);
  // Material drops score and due date, like the server.
  const material = createAssignment({ type: "Material", maxScore: 5 });
  assert.equal(material.status, 201);
  assert.equal(material.data.maxScore, null);
  assert.equal(material.data.dueDate, undefined);
  // Quizzes and video quizzes need editors the demo does not have.
  for (const type of ["Quiz", "VideoQuiz"]) {
    const response = createAssignment({ type });
    assert.equal(response.status, 501);
    assert.equal(errorMessage(response), DEMO_UNAVAILABLE_MESSAGE);
  }
  // An archived subject is read-only.
  const s = store();
  s.subjects[0].isAchieved = true;
  saveDemoStore(s);
  const archived = createAssignment();
  assert.equal(archived.status, 403);
  assert.equal(errorMessage(archived), "Subject is archived. It is read-only.");
  assert.equal(store().assignments.length, 2, "only the homework and material");
  void ready;
});

test("PATCH assignment: updates fields, clears the due date with null", () => {
  const { assignment } = prepared();
  const response = call("PATCH", "/v1/assignments", {
    query: { assignmentId: assignment.id },
    data: { title: "Homework one", dueDate: null, status: "Draft", maxScore: 15 },
  });
  assert.equal(response.status, 200);
  const updated = response.data as Assignment;
  assert.equal(updated.title, "Homework one");
  assert.equal(updated.status, "Draft");
  assert.equal(updated.maxScore, 15);
  assert.equal(updated.dueDate, undefined);
  assert.equal(store().assignments[0].title, "Homework one");

  assert.equal(
    call("PATCH", "/v1/assignments", {
      query: { assignmentId: UNKNOWN_ID },
      data: { title: "x" },
    }).status,
    404,
  );
  assert.equal(
    call("PATCH", "/v1/assignments", {
      query: { assignmentId: assignment.id },
      data: { status: "Hidden" },
    }).status,
    400,
  );
});

test("PATCH reorder: orders follow the list; unknown id is 404", () => {
  const { assignment } = prepared();
  const made = createAssignment().data;
  const response = call("PATCH", "/v1/assignments/reorder", {
    assignmentIds: [made.id, assignment.id],
  });
  assert.equal(response.status, 200);
  const s = store();
  assert.equal(s.assignments.find((a) => a.id === made.id)?.order, 1);
  assert.equal(s.assignments.find((a) => a.id === assignment.id)?.order, 2);
  assert.equal(
    call("PATCH", "/v1/assignments/reorder", {
      assignmentIds: [made.id, UNKNOWN_ID],
    }).status,
    404,
  );
});

test("DELETE assignment: gone with its students' work", () => {
  const { assignment, ready } = prepared();
  const response = call("DELETE", `/v1/assignments/${assignment.id}`);
  assert.equal(response.status, 200);
  assert.equal((response.data as Assignment).id, assignment.id);
  const s = store();
  assert.deepEqual(s.assignments, []);
  assert.deepEqual(s.studentOnAssignments, []);
  assert.deepEqual(s.fileOnStudentOnAssignments, []);
  assert.deepEqual(
    call("GET", `/v1/assignments/subject/${ready.subject.id}`).data,
    [],
  );
  assert.equal(
    call("GET", `/v1/student-on-assignments/assignment/${assignment.id}`)
      .status,
    404,
  );
  assert.equal(call("DELETE", `/v1/assignments/${assignment.id}`).status, 404);
});

test("AI, export and attachment routes stay unavailable", () => {
  const { assignment, rows } = prepared();
  const attempts: [Method, string][] = [
    ["PATCH", `/v1/assignments/update-skills/${assignment.id}`],
    ["PATCH", `/v1/assignments/embeding/${assignment.id}`],
    ["GET", `/v1/assignments/export-excel?subjectId=${assignment.subjectId}`],
    ["POST", "/v1/file-assignments"],
    ["POST", "/v1/file-on-student-assignments/download-all"],
    ["PATCH", "/v1/file-on-student-assignments/teacher"],
    ["DELETE", `/v1/file-on-student-assignments/${UNKNOWN_ID}/teacher`],
  ];
  for (const [method, path] of attempts) {
    const response = call(method, path, {});
    assert.equal(response.status, 501, `${method} ${path}`);
    assert.equal(errorMessage(response), DEMO_UNAVAILABLE_MESSAGE);
  }
  void rows;
});

// ---- Handlers: student work --------------------------------------------

test("GET student work of an assignment: every student with their files", () => {
  const { assignment, handedIn } = prepared();
  const rows = rowsOf(assignment.id);
  assert.equal(rows.length, 10);
  const withFiles = rows.filter((row) => row.files.length > 0);
  assert.deepEqual(
    withFiles.map((row) => row.id).sort(),
    handedIn.map((row) => row.id).sort(),
  );
  assert.ok(withFiles.every((row) => row.files[0].contentType === "TEXT"));
  assert.equal(
    call("GET", `/v1/student-on-assignments/assignment/${UNKNOWN_ID}`).status,
    404,
  );
});

test("GET student work by student and the teacher's file read", () => {
  const { handedIn, ready } = prepared();
  const row = handedIn[0];
  const byStudent = call(
    "GET",
    `/v1/student-on-assignments/student/${row.studentId}`,
  );
  assert.equal(byStudent.status, 200);
  assert.deepEqual(
    (byStudent.data as StudentOnAssignment[]).map((r) => r.id),
    [row.id],
  );
  assert.equal(
    call("GET", `/v1/student-on-assignments/student/${UNKNOWN_ID}`).status,
    404,
  );
  const files = call(
    "GET",
    `/v1/file-on-student-assignments/student-on-assignment/${row.id}/teacher`,
  );
  assert.equal(files.status, 200);
  assert.equal((files.data as unknown[]).length, 1);
  assert.equal(
    call(
      "GET",
      `/v1/file-on-student-assignments/student-on-assignment/${UNKNOWN_ID}/teacher`,
    ).status,
    404,
  );
  const teacherFiles = call(
    "GET",
    `/v1/file-assignments/assignment/${store().assignments[0].id}`,
  );
  assert.equal(teacherFiles.status, 200);
  assert.deepEqual(teacherFiles.data, []);
  assert.equal(
    call("GET", `/v1/file-assignments/assignment/${UNKNOWN_ID}`).status,
    404,
  );
  void ready;
});

test("PATCH student work: score and review, with the server's checks", () => {
  const { handedIn, assignment } = prepared();
  const row = handedIn[0];
  const response = review(row.id, 8);
  assert.equal(response.status, 200);
  const updated = response.data as StudentOnAssignment;
  assert.equal(updated.score, 8);
  assert.equal(updated.status, "REVIEWD");
  assert.ok(updated.reviewdAt);
  assert.ok(updated.completedAt, "keeps when it was handed in");
  const list = call("GET", `/v1/assignments/subject/${assignment.subjectId}`)
    .data as ResponseGetAssignmentsService;
  assert.equal(list[0].reviewNumber, 1);
  assert.equal(list[0].summitNumber, 2);

  const tooHigh = review(row.id, assignment.maxScore + 1);
  assert.equal(tooHigh.status, 400);
  assert.equal(errorMessage(tooHigh), "Score must be less than max score");
  assert.equal(review(UNKNOWN_ID, 1).status, 404);
  assert.equal(review(row.id, -1).status, 400);
  assert.equal(
    call("PATCH", "/v1/student-on-assignments", {
      query: { studentOnAssignmentId: row.id },
      body: { status: "DONE" },
    }).status,
    400,
  );

  // Back to "no work": both dates cleared.
  const reset = call("PATCH", "/v1/student-on-assignments", {
    query: { studentOnAssignmentId: row.id },
    body: { score: 0, status: "PENDDING" },
  }).data as StudentOnAssignment;
  assert.equal(reset.status, "PENDDING");
  assert.equal(reset.reviewdAt, undefined);
  assert.equal(reset.completedAt, undefined);

  // Assigning.
  const assigned = call("PATCH", "/v1/student-on-assignments", {
    query: { studentOnAssignmentId: row.id },
    body: { isAssigned: false },
  }).data as StudentOnAssignment;
  assert.equal(assigned.isAssigned, false);
});

test("POST and DELETE student work", () => {
  const { handedIn, assignment } = prepared();
  const row = handedIn[0];
  const comment = call("POST", "/v1/comment-assignments/teacher", {
    content: "Nice work",
    studentOnAssignmentId: row.id,
  });
  assert.equal(comment.status, 201);
  const deleted = call("DELETE", `/v1/student-on-assignments/${row.id}`);
  assert.equal(deleted.status, 200);
  const s = store();
  assert.ok(!s.studentOnAssignments.some((r) => r.id === row.id));
  assert.ok(
    !s.fileOnStudentOnAssignments.some((f) => f.studentOnAssignmentId === row.id),
  );
  assert.ok(
    !s.commentOnAssignments.some((c) => c.studentOnAssignmentId === row.id),
  );
  assert.equal(call("DELETE", `/v1/student-on-assignments/${row.id}`).status, 404);

  const again = call("POST", "/v1/student-on-assignments", {
    studentOnSubjectId: row.studentOnSubjectId,
    assignmentId: assignment.id,
  });
  assert.equal(again.status, 201);
  const made = again.data as StudentOnAssignment;
  assert.equal(made.isAssigned, false);
  assert.equal(made.status, "PENDDING");
  const duplicate = call("POST", "/v1/student-on-assignments", {
    studentOnSubjectId: row.studentOnSubjectId,
    assignmentId: assignment.id,
  });
  assert.equal(duplicate.status, 400);
  assert.equal(
    call("POST", "/v1/student-on-assignments", {
      studentOnSubjectId: UNKNOWN_ID,
      assignmentId: assignment.id,
    }).status,
    404,
  );
});

test("comments: teacher adds, reads, edits and deletes", () => {
  const { handedIn, store: s } = prepared();
  const row = handedIn[0];
  const path = `/v1/comment-assignments/studentOnAssignmentId/${row.id}/teacher`;
  assert.deepEqual(call("GET", path).data, []);
  const made = call("POST", "/v1/comment-assignments/teacher", {
    content: "Good start",
    studentOnAssignmentId: row.id,
  });
  assert.equal(made.status, 201);
  const comment = made.data as CommentOnAssignment;
  assert.equal(comment.content, "Good start");
  assert.equal(comment.userId, s.user.id);
  assert.equal(comment.firstName, s.user.firstName);
  assert.equal(comment.title, "Teacher");
  assert.equal((call("GET", path).data as unknown[]).length, 1);

  const edited = call("PATCH", "/v1/comment-assignments/teacher", {
    query: { commentOnAssignmentId: comment.id },
    body: { content: "Great start" },
  });
  assert.equal(edited.status, 200);
  assert.equal((edited.data as CommentOnAssignment).content, "Great start");

  assert.equal(
    call("POST", "/v1/comment-assignments/teacher", {
      content: "",
      studentOnAssignmentId: row.id,
    }).status,
    400,
  );
  assert.equal(
    call("POST", "/v1/comment-assignments/teacher", {
      content: "Hi",
      studentOnAssignmentId: UNKNOWN_ID,
    }).status,
    404,
  );
  assert.equal(
    call("GET", `/v1/comment-assignments/studentOnAssignmentId/${UNKNOWN_ID}/teacher`)
      .status,
    404,
  );

  const removed = call("DELETE", `/v1/comment-assignments/${comment.id}/teacher`);
  assert.equal(removed.status, 200);
  assert.deepEqual(call("GET", path).data, []);
  assert.equal(
    call("DELETE", `/v1/comment-assignments/${comment.id}/teacher`).status,
    404,
  );
});

test("routes are global: they work in topic 1's empty school", () => {
  useBrowser("first-subject");
  const schoolId = loadDemoStore("first-subject").school.id;
  const classroom = call("POST", "/v1/classes", {
    schoolId,
    title: "Room 1",
    level: "Grade 1",
    description: "",
  }).data as Classroom;
  const subject = call("POST", "/v1/subjects", {
    schoolId,
    classId: classroom.id,
    title: "Math",
    educationYear: "1/2026",
    description: "",
  }).data as Subject;
  assert.deepEqual(
    call("GET", `/v1/assignments/subject/${subject.id}`).data,
    [],
  );
  const made = call("POST", "/v1/assignments", {
    title: "First",
    type: "Assignment",
    status: "Published",
    maxScore: 10,
    beginDate: new Date().toISOString(),
    subjectId: subject.id,
  });
  assert.equal(made.status, 201);
  assert.deepEqual(rowsOf((made.data as Assignment).id), []);
});

// ---- Steps --------------------------------------------------------------

test("step open-classwork: the Classwork menu, or anything made later", () => {
  assert.ok(!doneIds().includes("open-classwork"));
  assert.ok(
    doneIds((s) => subjectRoute(s, "Classwork")).includes("open-classwork"),
  );
  assert.ok(
    doneIds((s) => assignmentRoute(s, s.assignments[0].id)).includes(
      "open-classwork",
    ),
  );
  createAssignment();
  assert.ok(doneIds().includes("open-classwork"), "evidence on any page");
});

test("step create-assignment: a new published assignment; drafts and deletes do not count", () => {
  createAssignment({ status: "Draft" });
  createAssignment({ type: "Material" });
  assert.ok(!doneIds().includes("create-assignment"));
  const made = createAssignment().data;
  assert.ok(doneIds().includes("create-assignment"));
  // Out of order: nothing earlier was needed.
  assert.ok(doneIds().includes("open-classwork"));

  call("DELETE", `/v1/assignments/${made.id}`);
  assert.ok(!doneIds().includes("create-assignment"), "un-ticks after delete");

  // Publishing a draft counts too.
  const draft = store().assignments.find((a) => a.status === "Draft");
  assert.ok(draft);
  call("PATCH", "/v1/assignments", {
    query: { assignmentId: draft.id },
    data: { status: "Published" },
  });
  assert.ok(doneIds().includes("create-assignment"));
});

test("step create-assignment: the prepared homework never counts, even renamed", () => {
  const { assignment } = prepared();
  call("PATCH", "/v1/assignments", {
    query: { assignmentId: assignment.id },
    data: { title: "Something new" },
  });
  assert.ok(!doneIds().includes("create-assignment"));
});

test("step assign-students: the new assignment reaches a student", () => {
  const made = createAssignment().data;
  assert.ok(!doneIds().includes("assign-students"));
  const [first] = rowsOf(made.id);
  call("PATCH", "/v1/student-on-assignments", {
    query: { studentOnAssignmentId: first.id },
    body: { isAssigned: true },
  });
  assert.ok(doneIds().includes("assign-students"));
  call("PATCH", "/v1/student-on-assignments", {
    query: { studentOnAssignmentId: first.id },
    body: { isAssigned: false },
  });
  assert.ok(!doneIds().includes("assign-students"));
  // Made with "assign all" from the start.
  createAssignment({ assignAll: true });
  assert.ok(doneIds().includes("assign-students"));
});

test("step open-student-work: the homework's Student work tab", () => {
  const { assignment } = prepared();
  assert.ok(
    !doneIds((s) => assignmentRoute(s, assignment.id)).includes(
      "open-student-work",
    ),
  );
  assert.ok(
    doneIds((s) => assignmentRoute(s, assignment.id, "studentwork")).includes(
      "open-student-work",
    ),
  );
  // A new assignment's Student work tab has nothing handed in.
  const made = createAssignment().data;
  assert.ok(
    !doneIds((s) => assignmentRoute(s, made.id, "studentwork")).includes(
      "open-student-work",
    ),
  );
  // An unknown assignment id in the URL does not count.
  assert.ok(
    !doneIds((s) => assignmentRoute(s, UNKNOWN_ID, "studentwork")).includes(
      "open-student-work",
    ),
  );
});

test("step open-handed-in-work: seen once the work panel shows", () => {
  const s = store();
  const step = topic.steps.find((st) => st.id === "open-handed-in-work");
  assert.ok(step && step.kind === "seen");
  markGuideSeen(s, step.seen);
  saveDemoStore(s);
  assert.ok(doneIds().includes("open-handed-in-work"));
});

test("step grade-work: a handed-in work reviewed with a score", () => {
  const { handedIn, rows } = prepared();
  const empty = rows.find((row) => row.status === "PENDDING");
  assert.ok(empty);
  review(empty.id, 5);
  assert.ok(!doneIds().includes("grade-work"), "no work handed in");
  // A score of 0 counts: the work shows as reviewed all the same.
  review(handedIn[0].id, 0);
  assert.ok(doneIds().includes("grade-work"), "reviewed with a score of 0");
  call("PATCH", "/v1/student-on-assignments", {
    query: { studentOnAssignmentId: handedIn[0].id },
    body: { status: "SUBMITTED" },
  });
  assert.ok(!doneIds().includes("grade-work"), "not reviewed");
  review(handedIn[0].id, 7);
  const done = doneIds();
  assert.ok(done.includes("grade-work"));
  // Grading proves the earlier "find it" steps.
  assert.ok(done.includes("open-classwork"));
  assert.ok(done.includes("open-student-work"));
  // Asking for an improvement un-ticks it.
  call("PATCH", "/v1/student-on-assignments", {
    query: { studentOnAssignmentId: handedIn[0].id },
    body: { status: "IMPROVED" },
  });
  assert.ok(!doneIds().includes("grade-work"));
});

test("steps follow deletion: deleting the homework or the subject un-ticks", () => {
  const { handedIn, assignment, ready } = prepared();
  review(handedIn[0].id, 9);
  createAssignment({ assignAll: true });
  assert.ok(doneIds().includes("grade-work"));
  call("DELETE", `/v1/assignments/${assignment.id}`);
  assert.ok(!doneIds().includes("grade-work"));
  assert.ok(doneIds().includes("create-assignment"));
  call("DELETE", `/v1/subjects/${ready.subject.id}`);
  const after = doneIds();
  assert.ok(!after.includes("create-assignment"));
  assert.ok(!after.includes("assign-students"));
  // Steps on a store without a subject do not throw.
  const s = store();
  assert.doesNotThrow(() =>
    guideProgress(topic, s, {
      pathname: "/school/[schoolId]",
      query: { schoolId: s.school.id },
    }),
  );
});

test("the whole topic, out of order, finishes", () => {
  const { handedIn } = prepared();
  review(handedIn[1].id, 6);
  const s = store();
  const seen = topic.steps.find((st) => st.kind === "seen");
  assert.ok(seen && seen.kind === "seen");
  markGuideSeen(s, seen.seen);
  saveDemoStore(s);
  createAssignment({ assignAll: true });
  const progress = guideProgress(topic, store(), subjectRoute(store()));
  assert.equal(progress.finished, true);
  assert.equal(progress.doneCount, topic.steps.length);
});

// ---- Ring targets -----------------------------------------------------

test("ring targets point at real buttons on each page", () => {
  const s = store();
  const target = (id: string, route: DemoRoute) => {
    const step = topic.steps.find((st) => st.id === id);
    assert.ok(step);
    return typeof step.target === "function" ? step.target(route) : step.target;
  };
  assert.equal(target("open-classwork", subjectRoute(s)), "menu-classwork");
  assert.equal(
    target("create-assignment", subjectRoute(s, "Classwork")),
    "create-classwork",
  );
  assert.equal(target("create-assignment", subjectRoute(s)), "menu-classwork");
  assert.equal(
    target("create-assignment", assignmentRoute(s, s.assignments[0].id)),
    "assignment-back",
  );
  assert.equal(
    target("assign-students", assignmentRoute(s, UNKNOWN_ID, "manageassigning")),
    "assign-all",
  );
  assert.equal(
    target("open-student-work", subjectRoute(s, "Classwork")),
    "classwork-card-with-work",
  );
  // The Review Work button of a handed-in work, else (no such panel open:
  // after a reload, or with another student chosen) the way into one.
  assert.deepEqual(
    target("grade-work", assignmentRoute(s, s.assignments[0].id, "studentwork")),
    ["review-work", "view-handed-in-work"],
  );
  assert.equal(
    target("grade-work", assignmentRoute(s, s.assignments[0].id)),
    "assignment-tab-studentwork",
  );
});
