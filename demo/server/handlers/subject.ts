// Subjects of the demo school, with their student and teacher rosters.
// Mirrors server src/subject/subject.service.ts createSubject: the limit is
// checked first, then the class; every student of the class is enrolled and
// the creator becomes the subject's admin teacher. The subject also gets the
// server's default point items, attendance tables and grade rules.

import type {
  Classroom,
  LineGroupOnSubject,
  Student,
  StudentOnSubject,
  Subject,
  TeacherOnSubject,
} from "../../../interfaces";
import { defaultBlurHash } from "../../../data/defaultBlurHash";
// Type-only: the services load axios and the API client at run time.
import type {
  RequestCreateSubjectService,
  RequestReorderSubjectsService,
  RequestUpdateSubjectService,
  ResponseGetSubjectBySchoolsService,
} from "../../../services/subject";
import { retireDemoIds } from "../../store";
import type { DemoStore } from "../../store";
import type { RouteFn } from "../router";
import { addSubjectDefaults, removeSubjectDefaults } from "./subjectDefaults";
import {
  bodyOf,
  CLASS_ARCHIVED,
  created,
  forbidden,
  newDemoId,
  nextOrder,
  notFound,
  ok,
  pick,
  timestamp,
} from "../responses";

const SUBJECT_NOT_FOUND = "Subject not found";

function findSubject(store: DemoStore, subjectId: string | undefined) {
  return store.subjects.find((subject) => subject.id === subjectId);
}

/** A 6-character hex join code no other demo subject uses, like the server's randomBytes(3). */
function newSubjectCode(store: DemoStore): string {
  const used = new Set(store.subjects.map((subject) => subject.code));
  let code = newDemoId().slice(0, 6);
  while (used.has(code)) code = newDemoId().slice(0, 6);
  return code;
}

/** Adds `student` to `subject`'s roster, as the server does on create. */
export function enrolStudent(
  store: DemoStore,
  student: Student,
  subject: Subject,
): StudentOnSubject {
  const now = timestamp() as unknown as string;
  const order = Number(student.number);
  const row: StudentOnSubject = {
    id: newDemoId(),
    createAt: now,
    updateAt: now,
    title: student.title,
    firstName: student.firstName,
    lastName: student.lastName,
    photo: student.photo,
    blurHash: student.blurHash ?? defaultBlurHash,
    number: student.number,
    totalSpeicalScore: 0,
    studentId: student.id,
    classId: student.classId,
    subjectId: subject.id,
    schoolId: student.schoolId,
    order: Number.isFinite(order) ? order : 0,
    isActive: true,
  };
  store.studentOnSubjects.push(row);
  return row;
}

/** Removes a subject with both of its rosters and its defaults. */
export function removeSubject(store: DemoStore, subjectId: string): void {
  if (store.subjects.some((subject) => subject.id === subjectId)) {
    retireDemoIds(store, [subjectId]);
  }
  store.subjects = store.subjects.filter((subject) => subject.id !== subjectId);
  store.studentOnSubjects = store.studentOnSubjects.filter(
    (row) => row.subjectId !== subjectId,
  );
  store.teacherOnSubjects = store.teacherOnSubjects.filter(
    (row) => row.subjectId !== subjectId,
  );
  removeSubjectDefaults(store, subjectId);
  // The server hides a deleted subject with everything in it (and the
  // scheduler removes it later); topics 2-7 keep these records per subject.
  const keep = <T extends { subjectId: string }>(rows: T[]) =>
    rows.filter((row) => row.subjectId !== subjectId);
  store.attendanceRows = keep(store.attendanceRows);
  store.attendances = keep(store.attendances);
  store.assignments = keep(store.assignments);
  store.fileOnAssignments = keep(store.fileOnAssignments);
  store.studentOnAssignments = keep(store.studentOnAssignments);
  store.fileOnStudentOnAssignments = keep(store.fileOnStudentOnAssignments);
  store.commentOnAssignments = keep(store.commentOnAssignments);
  store.scoreOnStudents = keep(store.scoreOnStudents);
}

const UPDATABLE_FIELDS = [
  "title",
  "educationYear",
  "description",
  "backgroundImage",
  "blurHash",
  "allowStudentDeleteWork",
  "allowStudentViewOverallScore",
  "allowStudentViewGrade",
  "allowStudentViewAttendance",
  "allowStudentViewScoreOnAssignment",
  "allowStudentDoneAssignmentInOrder",
  "allowHideStudentList",
  "allowSendNotificationOnStudentOnAssignmentToLine",
  "allowSendNotificationOnAssignmentToLine",
  "allowSendNotificationMorningSummaryToLine",
  "allowSendNotificationOnAnnouncementToLine",
] as const satisfies readonly (keyof RequestUpdateSubjectService["body"] &
  keyof Subject)[];

/**
 * What POST /v1/subjects does once its checks pass: the subject, every
 * student of the classroom enrolled, the demo teacher as its admin, and the
 * server's defaults (point items, attendance tables, grade ranges). Changes
 * `store`; nothing is saved here. Seeds use it too (demo/seeds/readySubject.ts).
 */
export function createDemoSubject(
  store: DemoStore,
  classroom: Classroom,
  input: { title: string; educationYear: string; description: string },
): Subject {
  const now = timestamp();
  // Defaults from the Subject model in the server's prisma schema.
  const subject: Subject = {
    id: newDemoId(),
    createAt: now,
    updateAt: now,
    title: input.title,
    educationYear: input.educationYear,
    description: input.description,
    order: nextOrder(store.subjects),
    classId: classroom.id,
    userId: store.user.id,
    schoolId: store.school.id,
    code: newSubjectCode(store),
    lineGroupId: null,
    isVerifyLine: false,
    verifyLineToken: null,
    wheelOfNamePath: null,
    allowStudentDeleteWork: true,
    allowStudentViewOverallScore: false,
    allowStudentViewGrade: false,
    allowStudentViewAttendance: true,
    allowStudentViewScoreOnAssignment: true,
    allowStudentDoneAssignmentInOrder: false,
    allowHideStudentList: false,
    allowSendNotificationOnStudentOnAssignmentToLine: false,
    allowSendNotificationOnAssignmentToLine: false,
    allowSendNotificationMorningSummaryToLine: false,
    allowSendNotificationOnAnnouncementToLine: false,
    isLocked: false,
    isAchieved: false,
    publicProgressToken: null,
    publicProgressLevel: "STATUS",
  };
  store.subjects.push(subject);

  for (const student of store.students) {
    if (student.classId === classroom.id) enrolStudent(store, student, subject);
  }

  const teacher: TeacherOnSubject = {
    id: newDemoId(),
    createAt: now,
    updateAt: now,
    status: "ACCEPT",
    role: "ADMIN",
    firstName: store.user.firstName,
    lastName: store.user.lastName,
    email: store.user.email,
    blurHash: store.user.blurHash ?? defaultBlurHash,
    photo: store.user.photo,
    phone: store.user.phone,
    userId: store.user.id,
    subjectId: subject.id,
    schoolId: store.school.id,
  };
  store.teacherOnSubjects.push(teacher);

  addSubjectDefaults(store, subject, classroom);
  return subject;
}

export function registerSubjectRoutes(route: RouteFn): void {
  // services/subject.ts CreateSubjectService
  route("POST", "/v1/subjects", (req, _params, store) => {
    const body = bodyOf<RequestCreateSubjectService>(req.body);
    if (body.schoolId !== store.school.id) return notFound("School not found");
    if (store.school.limitSubjectNumber < store.subjects.length + 1) {
      return forbidden("Subject number has reached limit");
    }
    const classroom = store.classrooms.find((c) => c.id === body.classId);
    if (!classroom) return notFound("Class not found");
    if (classroom.isAchieved) return forbidden(CLASS_ARCHIVED);

    const data: Subject = createDemoSubject(store, classroom, {
      title: String(body.title ?? ""),
      educationYear: String(body.educationYear ?? ""),
      description: String(body.description ?? ""),
    });
    return created(data);
  });

  // services/subject.ts GetSubjectBySchoolsBySchoolIdService
  route("GET", "/v1/subjects/school/:schoolId", (req, params, store) => {
    if (params.schoolId !== store.school.id) return forbidden("Access denied");
    const year = req.query.educationYear;
    const data: ResponseGetSubjectBySchoolsService = [];
    for (const subject of store.subjects) {
      if (year !== undefined && subject.educationYear !== year) continue;
      const classroom = store.classrooms.find((c) => c.id === subject.classId);
      if (!classroom) continue;
      data.push({
        ...subject,
        teachers: store.teacherOnSubjects.filter(
          (row) => row.subjectId === subject.id,
        ),
        class: classroom,
      });
    }
    return ok(data);
  });

  // services/subject.ts ReorderSubjectsService: order starts at 0, as on the server.
  route("PATCH", "/v1/subjects/reorder", (req, _params, store) => {
    const { subjectIds = [] } = bodyOf<RequestReorderSubjectsService>(req.body);
    const data: Subject[] = [];
    for (const [index, subjectId] of subjectIds.entries()) {
      const subject = findSubject(store, subjectId);
      if (!subject) return notFound(SUBJECT_NOT_FOUND);
      subject.order = index;
      subject.updateAt = timestamp();
      data.push(subject);
    }
    return ok(data);
  });

  // services/subject.ts GetSubjectByIdService
  route("GET", "/v1/subjects/:subjectId", (_req, params, store) => {
    const subject = findSubject(store, params.subjectId);
    if (!subject) return notFound(SUBJECT_NOT_FOUND);
    const data: Subject = subject;
    return ok(data);
  });

  // services/subject.ts UpdateSubjectService
  route("PATCH", "/v1/subjects", (req, _params, store) => {
    const input = bodyOf<RequestUpdateSubjectService>(req.body);
    const subject = findSubject(store, input.query?.subjectId);
    if (!subject) return notFound(SUBJECT_NOT_FOUND);
    if (input.body && typeof input.body === "object") {
      Object.assign(subject, pick<Subject>(input.body as Partial<Subject>, UPDATABLE_FIELDS));
    }
    subject.updateAt = timestamp();
    const data: Subject = subject;
    return ok(data);
  });

  // services/subject.ts DeleteSubjectService
  route("DELETE", "/v1/subjects/:subjectId", (_req, params, store) => {
    const subject = findSubject(store, params.subjectId);
    if (!subject) return notFound(SUBJECT_NOT_FOUND);
    removeSubject(store, subject.id);
    const data: Subject = subject;
    return ok(data);
  });

  // services/student-on-subjects.ts GetStudentOnSubjectBySubjectService
  route(
    "GET",
    "/v1/student-on-subjects/subject/:subjectId",
    (_req, params, store) => {
      if (!findSubject(store, params.subjectId)) {
        return notFound(SUBJECT_NOT_FOUND);
      }
      const data: StudentOnSubject[] = store.studentOnSubjects
        .filter((row) => row.subjectId === params.subjectId)
        .sort((a, b) => a.order - b.order);
      return ok(data);
    },
  );

  // services/teacher-on-subjects.ts GetTeacherOnSubjectBySubjectService
  route(
    "GET",
    "/v1/teacher-on-subjects/subject/:subjectId",
    (_req, params, store) => {
      if (!findSubject(store, params.subjectId)) {
        return notFound(SUBJECT_NOT_FOUND);
      }
      const data: TeacherOnSubject[] = store.teacherOnSubjects.filter(
        (row) => row.subjectId === params.subjectId,
      );
      return ok(data);
    },
  );

  // services/line-group.ts GetLineGroupsService: no LINE groups in the demo.
  route("GET", "/v1/subjects/:subjectId/line-groups", (_req, params, store) => {
    if (!findSubject(store, params.subjectId)) {
      return notFound(SUBJECT_NOT_FOUND);
    }
    const data: LineGroupOnSubject[] = [];
    return ok(data);
  });
}
