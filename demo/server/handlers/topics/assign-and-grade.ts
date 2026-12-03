// Fake-server routes owned by topic "assign-and-grade". Registered after
// readOnly.ts (demo/server/router.ts), so a pattern registered here replaces
// the read-only one. Routes are global: they answer in every topic's demo.
//
// Owns assignments, student work (StudentOnAssignment), the files on both
// (reads only) and the teacher's comments. Each handler mirrors the real one
// in servers/server-main-tatugaschool/src (assignment, student-on-assignment,
// file-assignment, file-on-student-assignment, comment-assignment): the same
// checks in the same order, the same messages and the same side effects.
// Left unregistered, so they answer "Not available in the demo": file
// uploads and attachments, Excel export, download-all, and the AI routes
// (update-skills, embeding). Quizzes and video quizzes cannot be created
// either: their editors read routes the demo does not have.
//
// The shared handlers that delete a subject or a student do not clean up
// this topic's records, so every read here skips records whose subject or
// enrolment is gone, as the real server's cascades would.

import type {
  Assignment,
  AssignmentStatus,
  AssignmentType,
  CommentOnAssignment,
  FileOnAssignment,
  FileOnStudentOnAssignment,
  StudentAssignmentStatus,
  StudentOnAssignment,
  Subject,
} from "../../../../interfaces";
// Type-only: the services load axios and the API client at run time.
import type {
  RequestCreateAssignmentService,
  RequestReorderAssignmentService,
  RequestUpdateAssignmentService,
  ResponseGetAssignmentByIdService,
  ResponseGetAssignmentsService,
} from "../../../../services/assignments";
import type {
  RequestUpdateStudentOnAssignmentService,
  ResponseGetStudentOnAssignmentsService,
  ResponseUpdateStudentOnAssignmentService,
} from "../../../../services/student-on-assignment";
import type {
  RequestCreateCommentTeacher,
  RequestUpdateCommentService,
  ResponseDeleteCommentService,
  ResponseGetCommentService,
} from "../../../../services/comment-assignment";
import type { DemoStore } from "../../../store";
import type { DemoResponse, RouteFn } from "../../router";
import {
  badRequest,
  bodyOf,
  created,
  forbidden,
  newDemoId,
  notFound,
  ok,
  timestamp,
  unavailable,
} from "../../responses";

// ---- Messages the real server sends -------------------------------------

const SUBJECT_NOT_FOUND = "Subject not found";
const SUBJECT_NOT_FOUND_CREATE = "Subject Not Found";
const SUBJECT_INVALID = "Subject is invaild";
const SUBJECT_LOCKED = "Subject is locked. Cannot make any changes!";
const SUBJECT_ARCHIVED = "Subject is archived. It is read-only.";
const ASSIGNMENT_NOT_FOUND = "Assignment not found";
const ASSIGNMENT_SCORE_REQUIRED =
  "Assign at and max score are required for assignment ";
const SUBJECT_FULL = "this subject is full of classworks";
const STUDENT_WORK_NOT_FOUND = "Student work not found";
const ASSIGNMENT_OR_ENROLMENT_NOT_FOUND =
  "Assignment Or StudentOnSubject not found";
const STUDENT_NOT_FOUND = "Student not found";
const SCORE_TOO_HIGH = "Score must be less than max score";
const SUBMISSION_NOT_FOUND = "studentOnAssignment is not found";
const COMMENT_NOT_FOUND = "Comment assignment is not found";
const ONLY_TEACHER_COMMENTS =
  "Only teacher in this subject can leave the comment";
const STUDENT_WORK_DELETED = "Student on assignment deleted successfully";

/** src/common/limits.ts COUNT_LIMIT */
const ASSIGNMENTS_PER_SUBJECT = 1_000;
const COMMENTS_PER_STUDENT_ASSIGNMENT = 1_000;

const ASSIGNMENT_STATUSES: readonly AssignmentStatus[] = ["Published", "Draft"];
const ASSIGNMENT_TYPES: readonly AssignmentType[] = [
  "Assignment",
  "Material",
  "VideoQuiz",
  "Quiz",
];
const STUDENT_STATUSES: readonly StudentAssignmentStatus[] = [
  "PENDDING",
  "SUBMITTED",
  "REVIEWD",
  "IMPROVED",
];

// ---- Store reads shared with the topic's steps --------------------------

export function findSubject(
  store: DemoStore,
  subjectId: string | undefined,
): Subject | undefined {
  return store.subjects.find((subject) => subject.id === subjectId);
}

/** The assignment, while it and its subject exist. */
export function findLiveAssignment(
  store: DemoStore,
  assignmentId: string | undefined,
): Assignment | undefined {
  const assignment = store.assignments.find((a) => a.id === assignmentId);
  if (!assignment || !findSubject(store, assignment.subjectId)) return undefined;
  return assignment;
}

/** An assignment's student work rows whose student is still enrolled. */
export function studentWorkOf(
  store: DemoStore,
  assignmentId: string,
): StudentOnAssignment[] {
  const enrolled = new Set(store.studentOnSubjects.map((row) => row.id));
  return store.studentOnAssignments.filter(
    (row) =>
      row.assignmentId === assignmentId && enrolled.has(row.studentOnSubjectId),
  );
}

/** What the student handed in (typed text, links, files) for one row. */
export function filesOfStudentWork(
  store: DemoStore,
  studentOnAssignmentId: string,
): FileOnStudentOnAssignment[] {
  return store.fileOnStudentOnAssignments.filter(
    (file) => file.studentOnAssignmentId === studentOnAssignmentId,
  );
}

/** True when at least one student has handed something in for it. */
export function hasHandedInWork(store: DemoStore, assignmentId: string): boolean {
  return studentWorkOf(store, assignmentId).some(
    (row) => filesOfStudentWork(store, row.id).length > 0,
  );
}

// ---- Small helpers --------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** class-validator's @Transform(Number) + @IsNumber + @Min(0). */
function toScore(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

/** The subject checks every write makes: locked, then archived. */
function writableSubject(subject: Subject): DemoResponse | null {
  if (subject.isLocked === true) return forbidden(SUBJECT_LOCKED);
  if (subject.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
  return null;
}

function withCounts(
  store: DemoStore,
  assignment: Assignment,
): ResponseGetAssignmentsService[number] {
  // src/assignment/submission-counts.ts toSubmissionCounts
  const counts = {
    studentAssign: 0,
    summitNumber: 0,
    penddingNumber: 0,
    reviewNumber: 0,
  };
  for (const row of studentWorkOf(store, assignment.id)) {
    counts.studentAssign += 1;
    if (row.status === "SUBMITTED") counts.summitNumber += 1;
    if (row.status === "PENDDING" && row.isAssigned) counts.penddingNumber += 1;
    if (row.status === "REVIEWD") counts.reviewNumber += 1;
  }
  return {
    ...assignment,
    ...counts,
    questions: [],
    files: store.fileOnAssignments.filter(
      (file) => file.assignmentId === assignment.id,
    ),
  };
}

/** Removes a row of student work with what hangs on it. */
function removeStudentWork(store: DemoStore, ids: Set<string>): void {
  store.studentOnAssignments = store.studentOnAssignments.filter(
    (row) => !ids.has(row.id),
  );
  store.fileOnStudentOnAssignments = store.fileOnStudentOnAssignments.filter(
    (file) => !ids.has(file.studentOnAssignmentId),
  );
  store.commentOnAssignments = store.commentOnAssignments.filter(
    (comment) => !ids.has(comment.studentOnAssignmentId),
  );
}

/** Validates the optional fields create and update share; null when fine. */
function invalidAssignmentFields(
  data: Record<string, unknown>,
): DemoResponse | null {
  if (data.title !== undefined) {
    if (typeof data.title !== "string") return badRequest("title must be a string");
    if (data.title.length > 999) {
      return badRequest("title must be shorter than or equal to 999 characters");
    }
  }
  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== "string") {
      return badRequest("description must be a string");
    }
  }
  for (const key of ["maxScore", "weight"] as const) {
    const value = data[key];
    if (value !== undefined && value !== null && toScore(value) === null) {
      return badRequest(`${key} must not be less than 0`);
    }
  }
  for (const key of ["beginDate", "dueDate"] as const) {
    const value = data[key];
    if (value !== undefined && value !== null && !isDateString(value)) {
      return badRequest(`${key} must be a valid ISO 8601 date string`);
    }
  }
  if (
    data.status !== undefined &&
    !ASSIGNMENT_STATUSES.includes(data.status as AssignmentStatus)
  ) {
    return badRequest(
      `status must be one of the following values: ${ASSIGNMENT_STATUSES.join(", ")}`,
    );
  }
  for (const key of ["preventFastForward", "allowStudentViewScore"] as const) {
    const value = data[key];
    if (value !== undefined && typeof value !== "boolean") {
      return badRequest(`${key} must be a boolean value`);
    }
  }
  if (data.tags !== undefined) {
    const tags = data.tags;
    if (
      !Array.isArray(tags) ||
      tags.length > 20 ||
      !tags.every((tag) => typeof tag === "string" && tag.length <= 30)
    ) {
      return badRequest("tags must be an array of up to 20 short strings");
    }
  }
  return null;
}

/** src/assignment/utils normalizeTags: trimmed, no blanks, no repeats. */
function normalizeTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const tag of tags) {
    if (typeof tag !== "string") continue;
    const trimmed = tag.trim().replace(/\s+/g, " ");
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  return out;
}

// ---- Routes ---------------------------------------------------------------

export function registerAssignAndGradeRoutes(route: RouteFn): void {
  registerAssignmentRoutes(route);
  registerStudentWorkRoutes(route);
  registerFileReadRoutes(route);
  registerCommentRoutes(route);
}

function registerAssignmentRoutes(route: RouteFn): void {
  // services/assignments.ts GetAssignmentsBySubjectIdService (Classwork)
  route("GET", "/v1/assignments/subject/:subjectId", (_req, params, store) => {
    if (!findSubject(store, params.subjectId)) {
      return notFound(SUBJECT_NOT_FOUND);
    }
    const data: ResponseGetAssignmentsService = store.assignments
      .filter((assignment) => assignment.subjectId === params.subjectId)
      .map((assignment) => withCounts(store, assignment));
    return ok(data);
  });

  // services/assignments.ts GetAssignmentByIdService
  route("GET", "/v1/assignments/:assignmentId", (_req, params, store) => {
    const assignment = findLiveAssignment(store, params.assignmentId);
    if (!assignment) return notFound(ASSIGNMENT_NOT_FOUND);
    const data: ResponseGetAssignmentByIdService = {
      ...assignment,
      files: store.fileOnAssignments.filter(
        (file) => file.assignmentId === assignment.id,
      ),
      // Skills come from the AI, which the demo does not have.
      skills: [],
    };
    return ok(data);
  });

  // services/assignments.ts CreateAssignmentService
  // (src/assignment/assignment.service.ts createAssignment)
  route("POST", "/v1/assignments", (req, _params, store) => {
    const input = bodyOf<RequestCreateAssignmentService>(req.body);
    const fields = input as Record<string, unknown>;
    if (typeof input.title !== "string" || input.title.trim() === "") {
      return badRequest("title should not be empty");
    }
    if (!ASSIGNMENT_TYPES.includes(input.type as AssignmentType)) {
      return badRequest(
        `type must be one of the following values: ${ASSIGNMENT_TYPES.join(", ")}`,
      );
    }
    if (input.status === undefined) return badRequest("status should not be empty");
    if (!isDateString(input.beginDate)) {
      return badRequest("beginDate must be a valid ISO 8601 date string");
    }
    if (typeof input.subjectId !== "string" || input.subjectId === "") {
      return badRequest("subjectId should not be empty");
    }
    const invalid = invalidAssignmentFields(fields);
    if (invalid) return invalid;
    if (input.assignAll !== undefined && typeof input.assignAll !== "boolean") {
      return badRequest("assignAll must be a boolean value");
    }
    // Quizzes and video quizzes open editors the demo cannot serve.
    if (input.type === "Quiz" || input.type === "VideoQuiz") {
      return unavailable();
    }
    const maxScore =
      input.maxScore === undefined || input.maxScore === null
        ? undefined
        : Number(input.maxScore);
    if (input.type === "Assignment" && (!input.beginDate || !maxScore)) {
      return badRequest(ASSIGNMENT_SCORE_REQUIRED);
    }
    const isMaterial = input.type === "Material";

    const subject = findSubject(store, input.subjectId);
    if (!subject) return notFound(SUBJECT_NOT_FOUND_CREATE);
    const readOnly = writableSubject(subject);
    if (readOnly) return readOnly;
    const inSubject = store.assignments.filter(
      (assignment) => assignment.subjectId === subject.id,
    );
    if (inSubject.length >= ASSIGNMENTS_PER_SUBJECT) {
      return badRequest(SUBJECT_FULL);
    }

    const now = timestamp();
    const assignment: Assignment = {
      id: newDemoId(),
      createAt: now,
      updateAt: now,
      title: input.title,
      // Prisma keeps null for what the request leaves out.
      description: (input.description ?? null) as unknown as string,
      maxScore: (isMaterial ? null : (maxScore ?? null)) as unknown as number,
      weight:
        isMaterial || input.weight === undefined || input.weight === null
          ? null
          : Number(input.weight),
      beginDate: new Date(input.beginDate).toISOString(),
      ...(!isMaterial && input.dueDate
        ? { dueDate: new Date(input.dueDate).toISOString() }
        : {}),
      subjectId: subject.id,
      order: (typeof input.order === "number"
        ? input.order
        : null) as unknown as number,
      schoolId: subject.schoolId,
      status: input.status as AssignmentStatus,
      type: input.type as AssignmentType,
      ...(typeof input.videoURL === "string" ? { videoURL: input.videoURL } : {}),
      ...(typeof input.preventFastForward === "boolean"
        ? { preventFastForward: input.preventFastForward }
        : {}),
      allowStudentViewScore:
        typeof fields.allowStudentViewScore === "boolean"
          ? fields.allowStudentViewScore
          : true,
      tags: normalizeTags(input.tags),
      rubricId: null,
    };
    store.assignments.push(assignment);

    // One row of student work per enrolled student, assigned only with
    // "assign all".
    const assignAll = input.assignAll === true;
    for (const enrolment of store.studentOnSubjects) {
      if (enrolment.subjectId !== subject.id) continue;
      const row: StudentOnAssignment = {
        id: newDemoId(),
        createAt: now,
        updateAt: now,
        title: enrolment.title,
        firstName: enrolment.firstName,
        lastName: enrolment.lastName,
        photo: enrolment.photo,
        blurHash: enrolment.blurHash,
        number: enrolment.number,
        score: null as unknown as number,
        body: null as unknown as string,
        isAssigned: assignAll,
        status: "PENDDING",
        studentId: enrolment.studentId,
        assignmentId: assignment.id,
        studentOnSubjectId: enrolment.id,
        schoolId: enrolment.schoolId,
        subjectId: enrolment.subjectId,
      };
      store.studentOnAssignments.push(row);
    }
    const data: Assignment = assignment;
    return created(data);
  });

  // services/assignments.ts ReorderAssignmentService
  route("PATCH", "/v1/assignments/reorder", (req, _params, store) => {
    const { assignmentIds } = bodyOf<RequestReorderAssignmentService>(req.body);
    if (
      !Array.isArray(assignmentIds) ||
      assignmentIds.length === 0 ||
      !assignmentIds.every((id) => typeof id === "string")
    ) {
      return badRequest("assignmentIds must contain at least 1 elements");
    }
    const assignments = assignmentIds.map((id) =>
      store.assignments.find((assignment) => assignment.id === id),
    );
    if (assignments.some((assignment) => !assignment)) {
      return notFound(ASSIGNMENT_NOT_FOUND);
    }
    const subject = findSubject(store, assignments[0]?.subjectId);
    if (!subject) return notFound(ASSIGNMENT_NOT_FOUND);
    if (subject.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
    const now = timestamp();
    const data: Assignment[] = assignments.map((assignment, index) => {
      const found = assignment as Assignment;
      found.order = index + 1;
      found.updateAt = now;
      return found;
    });
    return ok(data);
  });

  // services/assignments.ts UpdateAssignmentService
  route("PATCH", "/v1/assignments", (req, _params, store) => {
    const input = bodyOf<RequestUpdateAssignmentService>(req.body);
    if (!isRecord(input.query) || typeof input.query.assignmentId !== "string") {
      return badRequest("query.assignmentId should not be empty");
    }
    if (!isRecord(input.data)) return badRequest("data should not be empty");
    const assignment = store.assignments.find(
      (a) => a.id === input.query?.assignmentId,
    );
    if (!assignment) return notFound(ASSIGNMENT_NOT_FOUND);
    const data = input.data as Record<string, unknown>;
    const invalid = invalidAssignmentFields(data);
    if (invalid) return invalid;
    if (
      data.rubricId !== undefined &&
      data.rubricId !== null &&
      typeof data.rubricId !== "string"
    ) {
      return badRequest("rubricId must be a mongodb id");
    }
    const subject = findSubject(store, assignment.subjectId);
    if (!subject) return notFound(SUBJECT_NOT_FOUND_CREATE);
    const readOnly = writableSubject(subject);
    if (readOnly) return readOnly;

    const patch = input.data;
    if (patch.title !== undefined) assignment.title = patch.title;
    if (patch.description !== undefined) assignment.description = patch.description;
    if (patch.maxScore !== undefined && assignment.type !== "Quiz") {
      assignment.maxScore = Number(patch.maxScore);
    }
    if (patch.weight !== undefined) {
      assignment.weight = patch.weight === null ? null : Number(patch.weight);
    }
    if (patch.beginDate !== undefined) {
      assignment.beginDate = new Date(patch.beginDate).toISOString();
    }
    if (patch.dueDate === null) delete assignment.dueDate;
    else if (patch.dueDate !== undefined) {
      assignment.dueDate = new Date(patch.dueDate).toISOString();
    }
    if (patch.status !== undefined) assignment.status = patch.status;
    if (patch.videoURL !== undefined) assignment.videoURL = patch.videoURL;
    if (patch.preventFastForward !== undefined) {
      assignment.preventFastForward = patch.preventFastForward;
    }
    if (patch.allowStudentViewScore !== undefined) {
      assignment.allowStudentViewScore = patch.allowStudentViewScore;
    }
    if (patch.tags !== undefined) assignment.tags = normalizeTags(patch.tags);
    if (patch.rubricId !== undefined) assignment.rubricId = patch.rubricId;
    assignment.updateAt = timestamp();
    const response: Assignment = assignment;
    return ok(response);
  });

  // services/assignments.ts DeleteAssignmentService. The server only marks it
  // deleted; every read then leaves it and its student work out, so the demo
  // drops them.
  route("DELETE", "/v1/assignments/:assignmentId", (_req, params, store) => {
    const assignment = store.assignments.find((a) => a.id === params.assignmentId);
    if (!assignment) return notFound(ASSIGNMENT_NOT_FOUND);
    const subject = findSubject(store, assignment.subjectId);
    if (!subject) return notFound(SUBJECT_INVALID);
    const readOnly = writableSubject(subject);
    if (readOnly) return readOnly;
    store.assignments = store.assignments.filter((a) => a.id !== assignment.id);
    store.fileOnAssignments = store.fileOnAssignments.filter(
      (file) => file.assignmentId !== assignment.id,
    );
    removeStudentWork(
      store,
      new Set(
        store.studentOnAssignments
          .filter((row) => row.assignmentId === assignment.id)
          .map((row) => row.id),
      ),
    );
    const data: Assignment = assignment;
    return ok(data);
  });
}

function registerStudentWorkRoutes(route: RouteFn): void {
  // services/student-on-assignment.ts GetStudentOnAssignmentsByAssignmentIdService
  route(
    "GET",
    "/v1/student-on-assignments/assignment/:assignmentId",
    (_req, params, store) => {
      const assignment = findLiveAssignment(store, params.assignmentId);
      if (!assignment) return notFound(ASSIGNMENT_NOT_FOUND);
      const data: ResponseGetStudentOnAssignmentsService = studentWorkOf(
        store,
        assignment.id,
      ).map((row) => ({ ...row, files: filesOfStudentWork(store, row.id) }));
      return ok(data);
    },
  );

  // services/student-on-assignment.ts GetStudentOnAssignmentByStudentIdService
  // (the server answers a list, whatever the service's type says).
  route(
    "GET",
    "/v1/student-on-assignments/student/:studentId",
    (_req, params, store) => {
      if (!store.students.some((student) => student.id === params.studentId)) {
        return notFound(STUDENT_NOT_FOUND);
      }
      const live = new Set(
        store.assignments
          .filter((a) => findLiveAssignment(store, a.id))
          .map((a) => a.id),
      );
      const data: StudentOnAssignment[] = store.studentOnAssignments.filter(
        (row) => row.studentId === params.studentId && live.has(row.assignmentId),
      );
      return ok(data);
    },
  );

  // services/student-on-assignment.ts CreateStudentOnAssignmentService
  route("POST", "/v1/student-on-assignments", (req, _params, store) => {
    const input = bodyOf<{ studentOnSubjectId: string; assignmentId: string }>(
      req.body,
    );
    if (typeof input.studentOnSubjectId !== "string" || !input.studentOnSubjectId) {
      return badRequest("studentOnSubjectId should not be empty");
    }
    if (typeof input.assignmentId !== "string" || !input.assignmentId) {
      return badRequest("assignmentId should not be empty");
    }
    const assignment = findLiveAssignment(store, input.assignmentId);
    const enrolment = store.studentOnSubjects.find(
      (row) => row.id === input.studentOnSubjectId,
    );
    if (!assignment || !enrolment) {
      return notFound(ASSIGNMENT_OR_ENROLMENT_NOT_FOUND);
    }
    const subject = findSubject(store, enrolment.subjectId);
    if (!subject) return notFound(SUBJECT_INVALID);
    const readOnly = writableSubject(subject);
    if (readOnly) return readOnly;
    // @@unique([studentOnSubjectId, assignmentId])
    if (
      store.studentOnAssignments.some(
        (row) =>
          row.studentOnSubjectId === enrolment.id &&
          row.assignmentId === assignment.id,
      )
    ) {
      return badRequest("This student already has this assignment");
    }
    const now = timestamp();
    const data: StudentOnAssignment = {
      id: newDemoId(),
      createAt: now,
      updateAt: now,
      title: enrolment.title,
      firstName: enrolment.firstName,
      lastName: enrolment.lastName,
      photo: enrolment.photo,
      blurHash: enrolment.blurHash,
      number: enrolment.number,
      score: null as unknown as number,
      body: null as unknown as string,
      isAssigned: false,
      status: "PENDDING",
      studentId: enrolment.studentId,
      assignmentId: assignment.id,
      studentOnSubjectId: enrolment.id,
      schoolId: enrolment.schoolId,
      subjectId: enrolment.subjectId,
    };
    store.studentOnAssignments.push(data);
    return created(data);
  });

  // services/student-on-assignment.ts UpdateStudentOnAssignmentService: what
  // the teacher saves when grading (score + status) or assigning.
  route("PATCH", "/v1/student-on-assignments", (req, _params, store) => {
    const input = bodyOf<RequestUpdateStudentOnAssignmentService>(req.body);
    if (
      !isRecord(input.query) ||
      typeof input.query.studentOnAssignmentId !== "string"
    ) {
      return badRequest("query.studentOnAssignmentId should not be empty");
    }
    if (!isRecord(input.body)) return badRequest("body should not be empty");
    const patch = input.body as Record<string, unknown>;
    let score: number | undefined;
    if (patch.score !== undefined) {
      const parsed = toScore(patch.score);
      if (parsed === null) return badRequest("score must not be less than 0");
      score = parsed;
    }
    if (
      patch.body !== undefined &&
      patch.body !== null &&
      (typeof patch.body !== "string" || patch.body.length > 19999)
    ) {
      return badRequest("body must be a string");
    }
    if (
      patch.status !== undefined &&
      patch.status !== null &&
      !STUDENT_STATUSES.includes(patch.status as StudentAssignmentStatus)
    ) {
      return badRequest(
        `status must be one of the following values: ${STUDENT_STATUSES.join(", ")}`,
      );
    }
    if (
      patch.isAssigned !== undefined &&
      patch.isAssigned !== null &&
      typeof patch.isAssigned !== "boolean"
    ) {
      return badRequest("isAssigned must be a boolean value");
    }

    const row = store.studentOnAssignments.find(
      (r) => r.id === input.query?.studentOnAssignmentId,
    );
    const assignment = row && findLiveAssignment(store, row.assignmentId);
    if (!row || !assignment) return notFound(STUDENT_WORK_NOT_FOUND);
    if (score && score > assignment.maxScore) return badRequest(SCORE_TOO_HIGH);
    const subject = findSubject(store, row.subjectId);
    if (!subject) return notFound(SUBJECT_INVALID);
    const readOnly = writableSubject(subject);
    if (readOnly) return readOnly;

    if (score !== undefined) row.score = score;
    if (patch.body !== undefined) row.body = patch.body as string;
    if (typeof patch.isAssigned === "boolean") row.isAssigned = patch.isAssigned;
    const status = patch.status as StudentAssignmentStatus | undefined | null;
    if (status) row.status = status;
    const now = new Date().toISOString();
    if (status === "REVIEWD") row.reviewdAt = now;
    if (status === "SUBMITTED") row.completedAt = now;
    if (status === "PENDDING") {
      delete row.reviewdAt;
      delete row.completedAt;
    }
    row.updateAt = timestamp();
    const data: ResponseUpdateStudentOnAssignmentService = row;
    return ok(data);
  });

  // services/student-on-assignment.ts DeleteStudentOnAssignmentService
  route(
    "DELETE",
    "/v1/student-on-assignments/:studentOnAssignmentId",
    (_req, params, store) => {
      const row = store.studentOnAssignments.find(
        (r) => r.id === params.studentOnAssignmentId,
      );
      if (!row || !findLiveAssignment(store, row.assignmentId)) {
        return notFound(STUDENT_WORK_NOT_FOUND);
      }
      const subject = findSubject(store, row.subjectId);
      if (!subject) return notFound(SUBJECT_INVALID);
      const readOnly = writableSubject(subject);
      if (readOnly) return readOnly;
      removeStudentWork(store, new Set([row.id]));
      return ok({ message: STUDENT_WORK_DELETED });
    },
  );
}

// Reads only: uploading, renaming and deleting files stay unregistered.
function registerFileReadRoutes(route: RouteFn): void {
  // services/file-assignment.ts GetFileAssignmentService
  route(
    "GET",
    "/v1/file-assignments/assignment/:assignmentId",
    (_req, params, store) => {
      if (!findLiveAssignment(store, params.assignmentId)) {
        return notFound(ASSIGNMENT_NOT_FOUND);
      }
      const data: FileOnAssignment[] = store.fileOnAssignments.filter(
        (file) => file.assignmentId === params.assignmentId,
      );
      return ok(data);
    },
  );

  // services/file-on-student-assignment.ts
  // GetFileOnStudentAssignmentsByTeacherOnAssignmentIdService
  route(
    "GET",
    "/v1/file-on-student-assignments/student-on-assignment/:studentOnAssignmentId/teacher",
    (_req, params, store) => {
      const row = store.studentOnAssignments.find(
        (r) => r.id === params.studentOnAssignmentId,
      );
      if (!row || !findLiveAssignment(store, row.assignmentId)) {
        return notFound(STUDENT_WORK_NOT_FOUND);
      }
      const data: FileOnStudentOnAssignment[] = filesOfStudentWork(store, row.id);
      return ok(data);
    },
  );
}

function registerCommentRoutes(route: RouteFn): void {
  /** The row while its assignment is live, as assertSubmissionLive checks. */
  const liveRow = (store: DemoStore, id: unknown) => {
    const row = store.studentOnAssignments.find((r) => r.id === id);
    return row && findLiveAssignment(store, row.assignmentId) ? row : undefined;
  };

  // services/comment-assignment.ts GetCommentTeacherService
  route(
    "GET",
    "/v1/comment-assignments/studentOnAssignmentId/:studentOnAssignmentId/teacher",
    (_req, params, store) => {
      const row = liveRow(store, params.studentOnAssignmentId);
      if (!row) return notFound(SUBMISSION_NOT_FOUND);
      const data: ResponseGetCommentService = store.commentOnAssignments.filter(
        (comment) => comment.studentOnAssignmentId === row.id,
      );
      return ok(data);
    },
  );

  // services/comment-assignment.ts CreateCommentTeacherService
  route("POST", "/v1/comment-assignments/teacher", (req, _params, store) => {
    const input = bodyOf<RequestCreateCommentTeacher>(req.body);
    if (typeof input.content !== "string" || input.content.trim() === "") {
      return badRequest("content should not be empty");
    }
    const row = liveRow(store, input.studentOnAssignmentId);
    if (!row) return notFound(STUDENT_WORK_NOT_FOUND);
    const count = store.commentOnAssignments.filter(
      (comment) => comment.studentOnAssignmentId === row.id,
    ).length;
    if (count >= COMMENTS_PER_STUDENT_ASSIGNMENT) {
      return badRequest("this submission is full of comments");
    }
    const teacher = store.teacherOnSubjects.find(
      (t) => t.userId === store.user.id && t.subjectId === row.subjectId,
    );
    if (!teacher) return forbidden(ONLY_TEACHER_COMMENTS);
    const subject = findSubject(store, teacher.subjectId);
    if (!subject) return notFound(SUBJECT_INVALID);
    const readOnly = writableSubject(subject);
    if (readOnly) return readOnly;
    const now = timestamp() as unknown as string;
    const data: CommentOnAssignment = {
      id: newDemoId(),
      createAt: now,
      updateAt: now,
      content: input.content,
      title: "Teacher",
      firstName: store.user.firstName,
      lastName: store.user.lastName,
      photo: store.user.photo,
      // The server leaves status empty on a teacher's comment.
      status: undefined as unknown as CommentOnAssignment["status"],
      role: teacher.role,
      email: store.user.email,
      subjectId: row.subjectId,
      schoolId: teacher.schoolId,
      studentOnAssignmentId: row.id,
      teacherOnSubjectId: teacher.id,
      userId: store.user.id,
    };
    store.commentOnAssignments.push(data);
    return created(data);
  });

  // services/comment-assignment.ts UpdateCommentTeacherService
  route("PATCH", "/v1/comment-assignments/teacher", (req, _params, store) => {
    const input = bodyOf<RequestUpdateCommentService>(req.body);
    if (
      !isRecord(input.query) ||
      typeof input.query.commentOnAssignmentId !== "string"
    ) {
      return badRequest("query.commentOnAssignmentId should not be empty");
    }
    if (!isRecord(input.body)) return badRequest("body should not be empty");
    const content = input.body.content;
    if (content !== undefined && typeof content !== "string") {
      return badRequest("content must be a string");
    }
    const comment = store.commentOnAssignments.find(
      (c) => c.id === input.query?.commentOnAssignmentId,
    );
    if (!comment) return notFound(COMMENT_NOT_FOUND);
    const subject = findSubject(store, comment.subjectId);
    if (!subject) return notFound(SUBJECT_INVALID);
    if (subject.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
    if (content !== undefined) comment.content = content;
    comment.updateAt = timestamp() as unknown as string;
    const data: CommentOnAssignment = comment;
    return ok(data);
  });

  // services/comment-assignment.ts DeleteCommentTeacherService
  route(
    "DELETE",
    "/v1/comment-assignments/:commentOnAssignmentId/teacher",
    (_req, params, store) => {
      const comment = store.commentOnAssignments.find(
        (c) => c.id === params.commentOnAssignmentId,
      );
      if (!comment) return notFound(COMMENT_NOT_FOUND);
      const subject = findSubject(store, comment.subjectId);
      if (!subject) return notFound(SUBJECT_INVALID);
      const readOnly = writableSubject(subject);
      if (readOnly) return readOnly;
      store.commentOnAssignments = store.commentOnAssignments.filter(
        (c) => c.id !== comment.id,
      );
      const data: ResponseDeleteCommentService = comment;
      return ok(data);
    },
  );
}
