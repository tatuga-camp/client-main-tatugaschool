// Students of the demo classrooms. Mirrors server src/student/student.service.ts
// and student.repository.ts: a new student joins every subject of the class,
// edits reach those rosters, and deleting a student removes the roster rows.

import type { Student } from "../../../interfaces";
import { defaultBlurHash } from "../../../data/defaultBlurHash";
import { mascotAvatarUrl } from "../../../utils/mascot";
// Type-only: the services load axios and the API client at run time.
import type {
  RequestCreateStudentService,
  RequestUpdateStudentService,
} from "../../../services/student";
import type { DemoStore } from "../../store";
import type { RouteFn } from "../router";
import {
  badRequest,
  bodyOf,
  CLASS_ARCHIVED,
  created,
  forbidden,
  newDemoId,
  notFound,
  ok,
  pick,
  timestamp,
  unavailable,
} from "../responses";
import { enrolStudent } from "./subject";

const STUDENT_NOT_FOUND = "Student not found";

// The pictures the server picks from when a student is created without one.
const AVATAR_COUNT = 20;
const randomAvatar = () =>
  mascotAvatarUrl(Math.floor(Math.random() * AVATAR_COUNT) + 1);

function findStudent(store: DemoStore, studentId: string | undefined) {
  return store.students.find((student) => student.id === studentId);
}

function classroomOf(store: DemoStore, classId: string | undefined) {
  return store.classrooms.find((classroom) => classroom.id === classId);
}

export function registerStudentRoutes(route: RouteFn): void {
  // services/student.ts CreateStudentService
  route("POST", "/v1/students", (req, _params, store) => {
    const body = bodyOf<RequestCreateStudentService>(req.body);
    const classroom = classroomOf(store, body.classId);
    if (!classroom) return notFound("class not found");
    if (classroom.isAchieved) return forbidden(CLASS_ARCHIVED);
    const now = timestamp();
    const data: Student = {
      id: newDemoId(),
      createAt: now,
      updateAt: now,
      title: String(body.title ?? ""),
      firstName: String(body.firstName ?? ""),
      lastName: String(body.lastName ?? ""),
      // Kept as given; the server picks a default picture when none is sent.
      photo: body.photo || randomAvatar(),
      blurHash: body.photo ? body.blurHash : (body.blurHash ?? defaultBlurHash),
      number: String(body.number ?? ""),
      schoolId: classroom.schoolId,
      classId: classroom.id,
    };
    store.students.push(data);
    for (const subject of store.subjects) {
      if (subject.classId === classroom.id) enrolStudent(store, data, subject);
    }
    return created(data);
  });

  // services/student.ts GetStudentByIdService
  route("GET", "/v1/students/:studentId", (_req, params, store) => {
    const student = findStudent(store, params.studentId);
    if (!student) return notFound(STUDENT_NOT_FOUND);
    const data: Student = student;
    return ok(data);
  });

  // services/student.ts GetStudentsByClassIdService
  route("GET", "/v1/class/:classId", (_req, params, store) => {
    const data: Student[] = store.students.filter(
      (student) => student.classId === params.classId,
    );
    return ok(data);
  });

  // services/student.ts UpdateStudentService. A password is never stored.
  route("PATCH", "/v1/students", (req, _params, store) => {
    const input = bodyOf<RequestUpdateStudentService>(req.body);
    const body = input.body ?? {};
    if (body.photo && !body.blurHash) {
      return badRequest("BlurHash is required for photo");
    }
    const student = findStudent(store, input.query?.studentId);
    if (!student) return notFound(STUDENT_NOT_FOUND);
    if (classroomOf(store, student.classId)?.isAchieved) {
      return forbidden(CLASS_ARCHIVED);
    }
    const changes = pick(body, [
      "title",
      "firstName",
      "lastName",
      "photo",
      "number",
      "blurHash",
    ]);
    Object.assign(student, changes, { updateAt: timestamp() });
    for (const row of store.studentOnSubjects) {
      if (row.studentId !== student.id) continue;
      Object.assign(row, {
        title: student.title,
        firstName: student.firstName,
        lastName: student.lastName,
        photo: student.photo,
        blurHash: student.blurHash ?? row.blurHash,
        number: student.number,
        updateAt: student.updateAt as unknown as string,
      });
    }
    const data: Student = student;
    return ok(data);
  });

  // services/student.ts DeleteStudentService
  route("DELETE", "/v1/students/:studentId", (_req, params, store) => {
    const student = findStudent(store, params.studentId);
    if (!student) return notFound(STUDENT_NOT_FOUND);
    store.students = store.students.filter((s) => s.id !== student.id);
    store.studentOnSubjects = store.studentOnSubjects.filter(
      (row) => row.studentId !== student.id,
    );
    // The server's roster-row delete takes the student's records in each
    // subject with it: points, attendance, work and its files and comments.
    const works = new Set(
      store.studentOnAssignments
        .filter((work) => work.studentId === student.id)
        .map((work) => work.id),
    );
    store.studentOnAssignments = store.studentOnAssignments.filter(
      (work) => !works.has(work.id),
    );
    store.fileOnStudentOnAssignments = store.fileOnStudentOnAssignments.filter(
      (file) => !works.has(file.studentOnAssignmentId),
    );
    store.commentOnAssignments = store.commentOnAssignments.filter(
      (comment) => !works.has(comment.studentOnAssignmentId),
    );
    store.scoreOnStudents = store.scoreOnStudents.filter(
      (point) => point.studentId !== student.id,
    );
    store.attendances = store.attendances.filter(
      (attendance) => attendance.studentId !== student.id,
    );
    const data: Student = student;
    return ok(data);
  });

  // services/student.ts ResetPasswordStudentService: demo students have no accounts.
  route("PATCH", "/v1/students/:studentId/reset-password", () =>
    unavailable(),
  );
}
