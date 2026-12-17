import { beforeEach, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  Classroom,
  Student,
  StudentOnSubject,
  Subject,
  TeacherOnSubject,
} from "../../interfaces";
import { enterDemo } from "../mode";
import {
  DemoStore,
  loadDemoStore,
  resetDemoStore,
  saveDemoStore,
  subscribeDemoStore,
} from "../store";
import {
  DEMO_UNAVAILABLE_MESSAGE,
  DemoRequest,
  DemoResponse,
  handleDemoRequest,
  route,
} from "./router";

const HEX_ID = /^[0-9a-f]{24}$/;
const OTHER_ID = "0123456789abcdef01234567";

type Globals = {
  window?: unknown;
  localStorage?: unknown;
  sessionStorage?: unknown;
};
const globals = globalThis as unknown as Globals;

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

let local = memoryStorage();

beforeEach(() => {
  local = memoryStorage();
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
  method: DemoRequest["method"],
  path: string,
  body: unknown = undefined,
  query: Record<string, string> = {},
): DemoResponse {
  return handleDemoRequest({ method, path, query, body });
}

function store(): DemoStore {
  return loadDemoStore("first-subject");
}

type ApiError = { statusCode: number; message: string; error?: string };

function createClassroom(title = "Room 1"): Classroom {
  const response = call("POST", "/v1/classes", {
    schoolId: store().school.id,
    title,
    level: "Grade 1",
    description: "",
  });
  assert.equal(response.status, 201);
  return response.data as Classroom;
}

function createStudent(classId: string, number: string): Student {
  const response = call("POST", "/v1/students", {
    title: "Ms.",
    firstName: `First${number}`,
    lastName: `Last${number}`,
    number,
    classId,
  });
  assert.equal(response.status, 201);
  return response.data as Student;
}

function createSubject(classId: string, title = "Math"): Subject {
  const response = call("POST", "/v1/subjects", {
    title,
    educationYear: "1/2026",
    description: "",
    classId,
    schoolId: store().school.id,
  });
  assert.equal(response.status, 201);
  return response.data as Subject;
}

// --- routing ---------------------------------------------------------------

test("an unmatched route answers 501 with the demo message", () => {
  const response = call("GET", "/v1/nothing/like/this");
  assert.equal(DEMO_UNAVAILABLE_MESSAGE, "Not available in the demo");
  assert.deepEqual(response, {
    status: 501,
    data: { statusCode: 501, message: DEMO_UNAVAILABLE_MESSAGE },
  });
});

test("a known path with the wrong method answers 501", () => {
  assert.equal(call("DELETE", "/v1/users/me").status, 501);
});

test("a path without a leading slash matches", () => {
  const response = call("GET", "v1/notifications");
  assert.equal(response.status, 200);
  assert.deepEqual(response.data, []);
});

test("a trailing slash, a query string and a full URL are normalised", () => {
  const schoolId = store().school.id;
  createClassroom();
  const trailing = call("GET", `/v1/classes/school/${schoolId}/`);
  assert.equal(trailing.status, 200);
  assert.equal((trailing.data as unknown[]).length, 1);

  const inPath = call("GET", `/v1/classes/school/${schoolId}?isAchieved=true`);
  assert.equal(inPath.status, 200);
  assert.deepEqual(inPath.data, []);

  const full = call(
    "GET",
    `https://api.example.com/v1/classes/school/${schoolId}?isAchieved=false`,
  );
  assert.equal(full.status, 200);
  assert.equal((full.data as unknown[]).length, 1);
});

test("the query object wins over the query string in the path", () => {
  const schoolId = store().school.id;
  createClassroom();
  const response = call(
    "GET",
    `/v1/classes/school/${schoolId}?isAchieved=true`,
    undefined,
    { isAchieved: "false" },
  );
  assert.equal((response.data as unknown[]).length, 1);
});

test("the method is matched whatever its letter case", () => {
  const response = handleDemoRequest({
    method: "get" as unknown as DemoRequest["method"],
    path: "/v1/users/me",
    query: {},
    body: undefined,
  });
  assert.equal(response.status, 200);
});

test("a body sent as a JSON string is read like an object", () => {
  const response = call(
    "POST",
    "/v1/classes",
    JSON.stringify({
      schoolId: store().school.id,
      title: "From text",
      level: "Grade 2",
      description: "",
    }),
  );
  assert.equal(response.status, 201);
  assert.equal((response.data as Classroom).title, "From text");
});

test("a fixed path wins over a parameter path", () => {
  const a = createClassroom("A");
  const b = createClassroom("B");
  const response = call("PATCH", "/v1/classes/reorder", {
    classIds: [b.id, a.id],
  });
  assert.equal(response.status, 200);
  const byId = new Map(store().classrooms.map((c) => [c.id, c.order]));
  assert.equal(byId.get(b.id), 1);
  assert.equal(byId.get(a.id), 2);
});

test("route(): a later registration is used, and params are decoded", () => {
  route("GET", "/__test/echo/:word", (req, params) => ({
    status: 200,
    data: { word: params.word, q: req.query.q },
  }));
  const response = call("GET", "/__test/echo/a%20b?q=1");
  assert.deepEqual(response.data, { word: "a b", q: "1" });
});

test("a handler that throws answers 500 and the store is unchanged", () => {
  route("POST", "/__test/throw", (_req, _params, demoStore) => {
    demoStore.classrooms.push({
      id: OTHER_ID,
      createAt: new Date(),
      updateAt: new Date(),
      title: "half written",
      level: "x",
      isAchieved: false,
      order: 0,
      userId: demoStore.user.id,
      schoolId: demoStore.school.id,
    });
    throw new Error("boom");
  });
  const before = JSON.stringify(store());
  const response = call("POST", "/__test/throw", {});
  assert.equal(response.status, 500);
  assert.equal((response.data as ApiError).statusCode, 500);
  assert.equal(JSON.stringify(store()), before);
});

test("a non-2xx answer never saves what the handler changed", () => {
  route("POST", "/__test/reject", (_req, _params, demoStore) => {
    demoStore.school.title = "changed then rejected";
    return { status: 400, data: { statusCode: 400, message: "no" } };
  });
  const before = store().school.title;
  assert.equal(call("POST", "/__test/reject", {}).status, 400);
  assert.equal(store().school.title, before);
});

test("reads do not notify store subscribers, a write notifies once", () => {
  let calls = 0;
  const off = subscribeDemoStore(() => {
    calls += 1;
  });
  const schoolId = store().school.id;
  call("GET", "/v1/users/me");
  call("GET", `/v1/schools/${schoolId}`);
  call("GET", `/v1/classes/school/${schoolId}`);
  assert.equal(calls, 0);
  createClassroom();
  assert.equal(calls, 1);
  off();
});

test("without the demo flag nothing is answered from the store", () => {
  (
    globals.sessionStorage as ReturnType<typeof memoryStorage>
  ).map.clear();
  const response = call("GET", "/v1/users/me");
  assert.equal(response.status, 501);
});

// --- shell -----------------------------------------------------------------

test("shell: current user, schools and memberships come from the store", () => {
  const demo = store();
  const me = call("GET", "/v1/users/me");
  assert.equal(me.status, 200);
  assert.deepEqual(me.data, demo.user);

  const schools = call("GET", "/v1/schools");
  assert.deepEqual(schools.data, [demo.school]);

  const memberships = call("GET", "/v1/member-on-schools/user");
  assert.equal(memberships.status, 200);
  assert.deepEqual(memberships.data, [
    { ...demo.members[0], school: demo.school },
  ]);
});

test("shell: the support-chat hash is not available", () => {
  const response = call("GET", "/v1/users/me/tawk-hash");
  assert.equal(response.status, 501);
  assert.equal((response.data as ApiError).message, DEMO_UNAVAILABLE_MESSAGE);
});

// --- school ----------------------------------------------------------------

test("school: get by id returns the school with its counts", () => {
  const demo = store();
  const room = createClassroom();
  createSubject(room.id);
  const response = call("GET", `/v1/schools/${demo.school.id}`);
  assert.equal(response.status, 200);
  assert.deepEqual(response.data, {
    ...demo.school,
    user: demo.user,
    totalClass: 1,
    totalSubject: 1,
    totalTeacher: 1,
  });
});

test("school: an id that is not the demo school answers 404", () => {
  const response = call("GET", `/v1/schools/${OTHER_ID}`);
  assert.equal(response.status, 404);
  const data = response.data as ApiError;
  assert.equal(data.statusCode, 404);
  assert.equal(data.error, "Not Found");
  assert.equal(typeof data.message, "string");
});

test("school: members by school, and update is not available", () => {
  const demo = store();
  const members = call("GET", `/v1/member-on-schools/school/${demo.school.id}`);
  assert.deepEqual(members.data, demo.members);
  assert.equal(
    call("GET", `/v1/member-on-schools/school/${OTHER_ID}`).status,
    403,
  );

  const update = call("PATCH", "/v1/schools/", {
    query: { schoolId: demo.school.id },
    body: { title: "New name" },
  });
  assert.equal(update.status, 501);
  assert.equal(store().school.title, demo.school.title);
});

// --- classroom -------------------------------------------------------------

test("classroom: create, then list by school contains it", () => {
  const demo = store();
  const created = createClassroom("Room 1");
  assert.match(created.id, HEX_ID);
  assert.equal(created.schoolId, demo.school.id);
  assert.equal(created.userId, demo.user.id);
  assert.equal(created.isAchieved, false);
  assert.equal(typeof created.createAt, "string");

  const list = call("GET", `/v1/classes/school/${demo.school.id}`, undefined, {
    isAchieved: "false",
  });
  assert.equal(list.status, 200);
  assert.deepEqual(list.data, [
    { ...created, studentNumbers: 0, creator: demo.user },
  ]);
});

test("classroom: creating past limitClassNumber answers the limit error", () => {
  const demo = store();
  for (let i = 0; i < demo.school.limitClassNumber; i += 1) {
    createClassroom(`Room ${i + 1}`);
  }
  const response = call("POST", "/v1/classes", {
    schoolId: demo.school.id,
    title: "One too many",
    level: "Grade 1",
    description: "",
  });
  assert.equal(response.status, 403);
  assert.deepEqual(response.data, {
    message: "Class number has reached the limit",
    error: "Forbidden",
    statusCode: 403,
  });
  const list = call("GET", `/v1/classes/school/${demo.school.id}`);
  assert.equal((list.data as unknown[]).length, demo.school.limitClassNumber);
  assert.equal(store().classrooms.length, demo.school.limitClassNumber);
});

test("classroom: a student created in it shows in get-by-id", () => {
  const room = createClassroom();
  const student = createStudent(room.id, "1");
  assert.match(student.id, HEX_ID);
  assert.equal(student.classId, room.id);
  assert.equal(student.schoolId, store().school.id);
  assert.ok(student.photo.length > 0);

  const response = call("GET", `/v1/classes/${room.id}`);
  assert.equal(response.status, 200);
  const data = response.data as Classroom & { students: Student[] };
  assert.equal(data.id, room.id);
  assert.deepEqual(data.students, [student]);

  const list = call("GET", `/v1/classes/school/${store().school.id}`);
  assert.equal(
    (list.data as { studentNumbers: number }[])[0].studentNumbers,
    1,
  );
});

test("classroom: an unknown id answers 404", () => {
  const response = call("GET", `/v1/classes/${OTHER_ID}`);
  assert.equal(response.status, 404);
  assert.deepEqual(response.data, {
    message: "Class not found",
    error: "Not Found",
    statusCode: 404,
  });
});

test("classroom: update changes the fields sent and keeps the rest", () => {
  const room = createClassroom("Before");
  const response = call("PATCH", "/v1/classes", {
    query: { classId: room.id },
    body: { title: "After" },
  });
  assert.equal(response.status, 200);
  const updated = response.data as Classroom;
  assert.equal(updated.title, "After");
  assert.equal(updated.level, room.level);
  assert.equal(store().classrooms[0].title, "After");
  assert.equal(
    call("PATCH", "/v1/classes", {
      query: { classId: OTHER_ID },
      body: { title: "x" },
    }).status,
    404,
  );
});

test("classroom: the profile lock is saved and read back", () => {
  const room = createClassroom();
  call("PATCH", "/v1/classes", {
    query: { classId: room.id },
    body: { isProfileLocked: true },
  });
  const read = call("GET", `/v1/classes/${room.id}`);
  assert.equal((read.data as Classroom).isProfileLocked, true);
});

test("classroom: archiving moves it to the archived list with its subjects", () => {
  const demo = store();
  const room = createClassroom();
  const subject = createSubject(room.id);
  call("PATCH", "/v1/classes", {
    query: { classId: room.id },
    body: { isAchieved: true },
  });
  const active = call("GET", `/v1/classes/school/${demo.school.id}`, undefined, {
    isAchieved: "false",
  });
  const archived = call(
    "GET",
    `/v1/classes/school/${demo.school.id}`,
    undefined,
    { isAchieved: "true" },
  );
  assert.equal((active.data as unknown[]).length, 0);
  assert.equal((archived.data as unknown[]).length, 1);
  assert.equal(
    store().subjects.find((s) => s.id === subject.id)?.isAchieved,
    true,
  );
  // an archived classroom is read-only
  const add = call("POST", "/v1/students", {
    title: "Mr.",
    firstName: "Late",
    lastName: "Comer",
    number: "9",
    classId: room.id,
  });
  assert.equal(add.status, 403);
});

test("classroom: delete removes it, its students and its subjects", () => {
  const keep = createClassroom("Keep");
  const keptStudent = createStudent(keep.id, "1");
  const room = createClassroom("Remove");
  createStudent(room.id, "1");
  createStudent(room.id, "2");
  const subject = createSubject(room.id);

  const response = call("DELETE", `/v1/classes/${room.id}`);
  assert.equal(response.status, 200);
  assert.equal((response.data as Classroom).id, room.id);

  const after = store();
  // Remembered, so a reload of the deleted page restarts the topic.
  assert.ok(after.retiredIds?.includes(room.id));
  assert.ok(after.retiredIds?.includes((subject as { id: string }).id));
  assert.equal(after.retiredIds?.includes(keep.id), false);
  assert.deepEqual(
    after.classrooms.map((c) => c.id),
    [keep.id],
  );
  assert.deepEqual(
    after.students.map((s) => s.id),
    [keptStudent.id],
  );
  assert.equal(after.subjects.length, 0);
  assert.equal(after.studentOnSubjects.length, 0);
  assert.equal(after.teacherOnSubjects.length, 0);
  assert.equal(call("GET", `/v1/classes/${room.id}`).status, 404);
  assert.equal(call("DELETE", `/v1/classes/${room.id}`).status, 404);
});

test("classroom: deleting one frees a place under the limit", () => {
  const demo = store();
  const rooms = Array.from({ length: demo.school.limitClassNumber }, (_, i) =>
    createClassroom(`Room ${i + 1}`),
  );
  call("DELETE", `/v1/classes/${rooms[0].id}`);
  createClassroom("Fits again");
});

// --- student ---------------------------------------------------------------

test("student: photo and blurHash are kept as given", () => {
  const room = createClassroom();
  const response = call("POST", "/v1/students", {
    title: "Mr.",
    firstName: "Photo",
    lastName: "Given",
    number: "3",
    classId: room.id,
    photo: "https://example.com/p.png",
    blurHash: "HASH",
  });
  const student = response.data as Student;
  assert.equal(student.photo, "https://example.com/p.png");
  assert.equal(student.blurHash, "HASH");
});

test("student: create in an unknown classroom answers 404", () => {
  const response = call("POST", "/v1/students", {
    title: "Mr.",
    firstName: "No",
    lastName: "Class",
    number: "1",
    classId: OTHER_ID,
  });
  assert.equal(response.status, 404);
  assert.equal(store().students.length, 0);
});

test("student: get by id, update and delete", () => {
  const room = createClassroom();
  const student = createStudent(room.id, "1");
  assert.deepEqual(call("GET", `/v1/students/${student.id}`).data, student);

  const update = call("PATCH", "/v1/students", {
    query: { studentId: student.id },
    body: { firstName: "Renamed", number: "7", password: "secret" },
  });
  assert.equal(update.status, 200);
  const updated = update.data as Student;
  assert.equal(updated.firstName, "Renamed");
  assert.equal(updated.number, "7");
  assert.equal(updated.lastName, student.lastName);
  assert.equal("password" in updated, false);
  assert.equal(JSON.stringify(store()).includes("secret"), false);

  const remove = call("DELETE", `/v1/students/${student.id}`);
  assert.equal(remove.status, 200);
  assert.equal((remove.data as Student).id, student.id);
  assert.equal(store().students.length, 0);
  assert.equal(call("DELETE", `/v1/students/${student.id}`).status, 404);
});

test("student: a new photo without a blurHash is rejected like the server", () => {
  const room = createClassroom();
  const student = createStudent(room.id, "1");
  const response = call("PATCH", "/v1/students", {
    query: { studentId: student.id },
    body: { photo: "https://example.com/new.png" },
  });
  assert.equal(response.status, 400);
  assert.equal(store().students[0].photo, student.photo);
});

test("student: reset password is not available", () => {
  const room = createClassroom();
  const student = createStudent(room.id, "1");
  const response = call(
    "PATCH",
    `/v1/students/${student.id}/reset-password`,
  );
  assert.equal(response.status, 501);
});

// --- subject ---------------------------------------------------------------

test("subject: create enrols every student of the class and the demo teacher", () => {
  const demo = store();
  const room = createClassroom();
  const students = ["1", "2", "3"].map((n) => createStudent(room.id, n));
  const other = createClassroom("Other");
  createStudent(other.id, "1");

  const subject = createSubject(room.id, "Science");
  assert.match(subject.id, HEX_ID);
  assert.match(subject.code, /^[0-9a-f]{6}$/);
  assert.equal(subject.classId, room.id);
  assert.equal(subject.schoolId, demo.school.id);
  assert.equal(subject.userId, demo.user.id);
  assert.equal(subject.educationYear, "1/2026");
  assert.equal(subject.isLocked, false);

  const after = store();
  assert.equal(after.subjects.length, 1);
  assert.equal(after.studentOnSubjects.length, 3);
  assert.equal(after.teacherOnSubjects.length, 1);

  const roster = call("GET", `/v1/student-on-subjects/subject/${subject.id}`);
  assert.equal(roster.status, 200);
  const rows = roster.data as StudentOnSubject[];
  assert.deepEqual(
    rows.map((r) => r.studentId),
    students.map((s) => s.id),
  );
  for (const row of rows) {
    assert.match(row.id, HEX_ID);
    assert.equal(row.subjectId, subject.id);
    assert.equal(row.classId, room.id);
    assert.equal(row.isActive, true);
    assert.equal(row.totalSpeicalScore, 0);
  }
  assert.deepEqual(
    rows.map((r) => r.order),
    [1, 2, 3],
  );

  const teachers = call("GET", `/v1/teacher-on-subjects/subject/${subject.id}`);
  const teacherRows = teachers.data as TeacherOnSubject[];
  assert.equal(teacherRows.length, 1);
  assert.equal(teacherRows[0].userId, demo.user.id);
  assert.equal(teacherRows[0].role, "ADMIN");
  assert.equal(teacherRows[0].status, "ACCEPT");
  assert.equal(teacherRows[0].subjectId, subject.id);
});

test("subject: list by school filters by year and carries teachers and class", () => {
  const demo = store();
  const room = createClassroom();
  const subject = createSubject(room.id);
  const list = call("GET", `/v1/subjects/school/${demo.school.id}`, undefined, {
    educationYear: "1/2026",
  });
  assert.equal(list.status, 200);
  const rows = list.data as (Subject & {
    teachers: TeacherOnSubject[];
    class: Classroom;
  })[];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, subject.id);
  assert.equal(rows[0].class.id, room.id);
  assert.equal(rows[0].teachers.length, 1);

  const otherYear = call(
    "GET",
    `/v1/subjects/school/${demo.school.id}`,
    undefined,
    { educationYear: "2/2026" },
  );
  assert.deepEqual(otherYear.data, []);
  assert.equal(call("GET", `/v1/subjects/school/${OTHER_ID}`).status, 403);
});

test("subject: get by id, and an unknown id answers 404", () => {
  const room = createClassroom();
  const subject = createSubject(room.id);
  assert.deepEqual(call("GET", `/v1/subjects/${subject.id}`).data, subject);
  const missing = call("GET", `/v1/subjects/${OTHER_ID}`);
  assert.equal(missing.status, 404);
  assert.equal((missing.data as ApiError).error, "Not Found");
  assert.equal(
    call("GET", `/v1/student-on-subjects/subject/${OTHER_ID}`).status,
    404,
  );
  assert.equal(
    call("GET", `/v1/teacher-on-subjects/subject/${OTHER_ID}`).status,
    404,
  );
});

test("subject: creating past limitSubjectNumber answers the limit error", () => {
  const demo = store();
  const room = createClassroom();
  for (let i = 0; i < demo.school.limitSubjectNumber; i += 1) {
    createSubject(room.id, `Subject ${i + 1}`);
  }
  const response = call("POST", "/v1/subjects", {
    title: "One too many",
    educationYear: "1/2026",
    description: "",
    classId: room.id,
    schoolId: demo.school.id,
  });
  assert.equal(response.status, 403);
  assert.deepEqual(response.data, {
    message: "Subject number has reached limit",
    error: "Forbidden",
    statusCode: 403,
  });
  assert.equal(store().subjects.length, demo.school.limitSubjectNumber);
  assert.equal(
    store().teacherOnSubjects.length,
    demo.school.limitSubjectNumber,
  );
});

test("subject: create for an unknown classroom answers 404 and adds nothing", () => {
  const response = call("POST", "/v1/subjects", {
    title: "No class",
    educationYear: "1/2026",
    description: "",
    classId: OTHER_ID,
    schoolId: store().school.id,
  });
  assert.equal(response.status, 404);
  assert.equal(store().subjects.length, 0);
});

test("subject: codes are unique", () => {
  const room = createClassroom();
  const codes = [1, 2, 3].map((n) => createSubject(room.id, `S${n}`).code);
  assert.equal(new Set(codes).size, 3);
});

test("subject: update changes the fields sent", () => {
  const room = createClassroom();
  const subject = createSubject(room.id);
  const response = call("PATCH", "/v1/subjects/", {
    query: { subjectId: subject.id },
    body: { title: "Renamed", allowStudentViewGrade: true },
  });
  assert.equal(response.status, 200);
  const updated = response.data as Subject;
  assert.equal(updated.title, "Renamed");
  assert.equal(updated.allowStudentViewGrade, true);
  assert.equal(updated.code, subject.code);
  assert.equal(store().subjects[0].title, "Renamed");
});

test("subject: line groups are empty", () => {
  const room = createClassroom();
  const subject = createSubject(room.id);
  const response = call("GET", `/v1/subjects/${subject.id}/line-groups`);
  assert.equal(response.status, 200);
  assert.deepEqual(response.data, []);
});

test("subject: a student added later joins the class's subjects, and follows edits and deletion", () => {
  const room = createClassroom();
  const subject = createSubject(room.id);
  assert.equal(store().studentOnSubjects.length, 0);

  const student = createStudent(room.id, "4");
  let rows = store().studentOnSubjects;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].studentId, student.id);
  assert.equal(rows[0].subjectId, subject.id);
  assert.equal(rows[0].firstName, student.firstName);

  call("PATCH", "/v1/students", {
    query: { studentId: student.id },
    body: { firstName: "Renamed" },
  });
  rows = store().studentOnSubjects;
  assert.equal(rows[0].firstName, "Renamed");

  call("DELETE", `/v1/students/${student.id}`);
  assert.equal(store().studentOnSubjects.length, 0);
});

test("subject: delete removes it with its rosters, reorder sets the order", () => {
  const room = createClassroom();
  createStudent(room.id, "1");
  const a = createSubject(room.id, "A");
  const b = createSubject(room.id, "B");

  const reorder = call("PATCH", "/v1/subjects/reorder", {
    subjectIds: [b.id, a.id],
  });
  assert.equal(reorder.status, 200);
  const order = new Map(store().subjects.map((s) => [s.id, s.order]));
  assert.equal(order.get(b.id), 0);
  assert.equal(order.get(a.id), 1);

  const remove = call("DELETE", `/v1/subjects/${a.id}`);
  assert.equal(remove.status, 200);
  const after = store();
  assert.deepEqual(
    after.subjects.map((s) => s.id),
    [b.id],
  );
  assert.ok(after.studentOnSubjects.every((r) => r.subjectId === b.id));
  assert.ok(after.teacherOnSubjects.every((r) => r.subjectId === b.id));
  assert.equal(after.studentOnSubjects.length, 1);
  assert.equal(after.students.length, 1);
});

test("what a handler returns is what a reload reads back", () => {
  const room = createClassroom();
  const student = createStudent(room.id, "1");
  const subject = createSubject(room.id);
  const demo = store();
  assert.deepEqual(demo.classrooms[0], room);
  assert.deepEqual(demo.students[0], student);
  assert.deepEqual(demo.subjects[0], subject);
});

test("a store saved from outside the server is what handlers read", () => {
  const demo = store();
  demo.school.title = "Edited elsewhere";
  saveDemoStore(demo);
  const response = call("GET", `/v1/schools/${demo.school.id}`);
  assert.equal((response.data as { title: string }).title, "Edited elsewhere");
});
