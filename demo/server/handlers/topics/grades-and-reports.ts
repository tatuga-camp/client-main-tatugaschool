// Fake-server routes owned by topic "grades-and-reports". Registered after
// readOnly.ts (demo/server/router.ts), so a pattern registered here replaces
// the read-only one. Routes are global: they answer in every topic's demo, so
// none of them assumes the seed's records exist.
//
// Mirrors servers/server-main-tatugaschool (checked 2026-12-02):
// - GET  /v1/assignments/subject/:subjectId/overview
//        AssignmentService.getOverviewScoreOnAssignments
// - GET  /v1/student-on-subjects/:studentOnSubjectId/report
//        StudentOnSubjectService.getSummaryData + getGradeOnStudent
// - GET  /v1/classes/:classId/grade-summary
//        ClassService.getGradeSummaryReport
// - POST /v1/grades, PATCH /v1/grades
//        GradeController / GradeService.create, update, validateGradeRanges
//        (+ the class-validator DTOs in src/grade/dto)
// Excel export and the public progress (share) link stay unregistered, so
// they answer 501 "Not available in the demo".

import type {
  Assignment,
  Grade,
  GradeRule,
  ScoreOnStudent,
  StudentOnAssignment,
} from "../../../../interfaces";
// Type-only: the services load axios and the API client at run time.
import type { ResponseGetOverviewAssignmentService } from "../../../../services/assignments";
import type { ResponseGetGradeSummaryOnClassroomService } from "../../../../services/class";
import type { RequestCreateGradeService, RequestUpdateGradeService } from "../../../../services/grade";
import type { ResponseGetStudentOnSubjectReportService } from "../../../../services/student-on-subjects";
import type { DemoStore } from "../../../store";
import type { DemoResponse, RouteFn } from "../../router";
import {
  badRequest,
  bodyOf,
  created,
  forbidden,
  notFound,
  ok,
  serverError,
  timestamp,
  newDemoId,
  unavailable,
} from "../../responses";

// The server's own messages.
const SUBJECT_NOT_FOUND = "Subject Not Found";
const CLASS_NOT_FOUND = "Class not found";
const STUDENT_ON_SUBJECT_NOT_FOUND = "StudentOnSubject is invaild or not found";
const GRADE_RANGE_NOT_FOUND = "GradeRangeId is invaild";
const SUBJECT_ARCHIVED = "Subject is archived. It is read-only.";
/** LIST_LIMIT.GRADE_RANGES in src/common/limits.ts. */
const MAX_GRADE_RANGES = 30;

/** GradeService.assignGrade's rules when a subject has no grade record. */
const SERVER_DEFAULT_RULES: GradeRule[] = [
  { min: 80, max: 100, grade: "4" },
  { min: 75, max: 79, grade: "3.5" },
  { min: 70, max: 74, grade: "3" },
  { min: 65, max: 69, grade: "2.5" },
  { min: 60, max: 64, grade: "2" },
  { min: 55, max: 59, grade: "1.5" },
  { min: 50, max: 54, grade: "1" },
  { min: 0, max: 49, grade: "0" },
];

const MONGO_ID = /^[0-9a-f]{24}$/i;

/** Assignments soft-deleted by the classwork topic carry `isDeleted: true`. */
function isLive(assignment: Assignment): boolean {
  return (assignment as Assignment & { isDeleted?: boolean }).isDeleted !== true;
}

/** GradeService.assignGrade. */
export function assignGrade(totalScore: number, rules: GradeRule[] | null): string {
  const sorted = [...(rules ?? SERVER_DEFAULT_RULES)].sort((a, b) => b.min - a.min);
  return sorted.find((rule) => totalScore >= rule.min)?.grade || "N/A";
}

// ---- Grade ranges: DTO checks and validateGradeRanges ---------------------

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * The class-validator messages the global ValidationPipe answers with for
 * `gradeRanges` (prefix "gradeRanges" or "body.gradeRanges"). Empty: valid.
 */
function gradeRangeDtoErrors(value: unknown, prefix: string): string[] {
  if (!Array.isArray(value)) {
    return [
      `${prefix} must contain no more than ${MAX_GRADE_RANGES} elements`,
      `${prefix} must contain at least 2 elements`,
      `${prefix} must be an array`,
      `${prefix} should not be empty`,
    ];
  }
  const errors: string[] = [];
  if (value.length > MAX_GRADE_RANGES) {
    errors.push(`${prefix} must contain no more than ${MAX_GRADE_RANGES} elements`);
  }
  if (value.length < 2) errors.push(`${prefix} must contain at least 2 elements`);
  value.forEach((item, index) => {
    const at = `${prefix}.${index}`;
    if (typeof item !== "object" || item === null) {
      errors.push(`nested property ${prefix} must be either object or array`);
      return;
    }
    const rule = item as Record<string, unknown>;
    for (const key of ["min", "max"] as const) {
      if (!isNumber(rule[key])) {
        errors.push(`${at}.${key} must be a number conforming to the specified constraints`);
      }
    }
    if (typeof rule.grade !== "string") {
      errors.push(`${at}.grade must be a string`);
    } else if (rule.grade === "") {
      errors.push(`${at}.grade should not be empty`);
    } else if (rule.grade.length > 255) {
      errors.push(`${at}.grade must be shorter than or equal to 255 characters`);
    }
  });
  return errors;
}

/** What the whitelisting ValidationPipe keeps of each rule (the client also sends an `id`). */
function cleanRules(value: unknown[]): GradeRule[] {
  return value.map((item) => {
    const rule = item as GradeRule;
    return { min: rule.min, max: rule.max, grade: rule.grade };
  });
}

/**
 * GradeService.validateGradeRanges: sorts `ranges` by min (in place, like the
 * server, which then stores them in that order) and returns the first
 * problem, or null.
 */
export function gradeRangesProblem(ranges: GradeRule[]): string | null {
  if (!Array.isArray(ranges) || ranges.length === 0) {
    return "Grade ranges must be a non-empty array";
  }
  ranges.sort((a, b) => a.min - b.min);
  for (let i = 0; i < ranges.length; i += 1) {
    const range = ranges[i];
    if (range.min > range.max) {
      return `Invalid range: min (${range.min}) cannot be greater than max (${range.max})`;
    }
    if (i > 0) {
      const prev = ranges[i - 1];
      if (range.min <= prev.max) {
        return `Overlapping ranges detected: ${prev.grade} (${prev.min}-${prev.max}) conflicts with ${range.grade} (${range.min}-${range.max})`;
      }
      if (range.min !== prev.max + 1) {
        return `Gap detected between ${prev.grade} (${prev.min}-${prev.max}) and ${range.grade} (${range.min}-${range.max})`;
      }
    }
  }
  if (ranges[0].min !== 0) return "The first grade range must start at 0";
  if (ranges[ranges.length - 1].max !== 100) {
    return "The last grade range must end at 100";
  }
  return null;
}

function validationError(messages: string[]): DemoResponse {
  return {
    status: 400,
    data: { message: messages, error: "Bad Request", statusCode: 400 },
  };
}

// ---- Reads ------------------------------------------------------------------

/** The fields the overview selects for each submission (OVERVIEW_SUBMISSION_SELECT). */
function overviewSubmission(work: StudentOnAssignment): StudentOnAssignment {
  const picked = {
    id: work.id,
    assignmentId: work.assignmentId,
    studentOnSubjectId: work.studentOnSubjectId,
    studentId: work.studentId,
    score: work.score,
    status: work.status,
    isAssigned: work.isAssigned,
    firstName: work.firstName,
    lastName: work.lastName,
    number: work.number,
    photo: work.photo,
  };
  // The server sends only these; the client type names the full record.
  return picked as StudentOnAssignment;
}

function overview(store: DemoStore, subjectId: string): ResponseGetOverviewAssignmentService {
  const assignments = store.assignments.filter(
    (a) =>
      a.subjectId === subjectId &&
      isLive(a) &&
      a.status === "Published" &&
      (a.type === "Assignment" || a.type === "VideoQuiz" || a.type === "Quiz"),
  );
  const works = store.studentOnAssignments.filter((w) => w.subjectId === subjectId);
  const points = store.scoreOnStudents.filter((p) => p.subjectId === subjectId);
  return {
    grade: store.grades.find((g) => g.subjectId === subjectId) ?? null,
    assignments: assignments.map((assignment) => ({
      assignment,
      students: works
        .filter((w) => w.assignmentId === assignment.id)
        .map(overviewSubmission),
    })),
    // Every point item of the subject, as the server reads them.
    scoreOnSubjects: store.scoreOnSubjects
      .filter((item) => item.subjectId === subjectId)
      .map((scoreOnSubject) => ({
        scoreOnSubject,
        students: points.filter((p) => p.scoreOnSubjectId === scoreOnSubject.id),
      })),
  };
}

function report(
  store: DemoStore,
  studentOnSubjectId: string,
): ResponseGetStudentOnSubjectReportService | null {
  const row = store.studentOnSubjects.find((r) => r.id === studentOnSubjectId);
  if (!row) return null;
  const subject = store.subjects.find((s) => s.id === row.subjectId);
  const student = store.students.find((s) => s.id === row.studentId);
  const classroom = store.classrooms.find(
    (c) => c.id === (student?.classId ?? row.classId),
  );
  const homeroom =
    classroom?.userId === store.user.id
      ? `${store.user.firstName} ${store.user.lastName}`
      : "No Data No Data";

  // Attendance: every check of the subject, and this student's statuses
  // counted in the order they first appear.
  const totalHours = store.attendanceRows.filter(
    (r) => r.subjectId === row.subjectId,
  ).length;
  const counts = new Map<string, number>();
  for (const attendance of store.attendances) {
    if (attendance.studentOnSubjectId !== row.id) continue;
    counts.set(attendance.status, (counts.get(attendance.status) ?? 0) + 1);
  }

  // getGradeOnStudent: published Assignment and Quiz work only.
  const grade = store.grades.find((g) => g.subjectId === row.subjectId) ?? null;
  const assignments = store.assignments.filter(
    (a) =>
      a.subjectId === row.subjectId &&
      isLive(a) &&
      a.status === "Published" &&
      (a.type === "Assignment" || a.type === "Quiz"),
  );
  const marked = store.studentOnAssignments
    .filter((w) => w.studentOnSubjectId === row.id)
    .flatMap((work) => {
      const assignment = assignments.find((a) => a.id === work.assignmentId);
      if (!assignment) return [];
      let pureScore = work.score ?? 0;
      if (assignment.weight !== null) {
        pureScore = assignment.maxScore
          ? (pureScore / assignment.maxScore) * assignment.weight
          : 0;
      }
      return [{ assignment, pureScore }];
    });

  const items = store.scoreOnSubjects.filter((s) => s.subjectId === row.subjectId);
  const grouped = new Map<string, ScoreOnStudent[]>();
  for (const point of store.scoreOnStudents) {
    if (point.studentOnSubjectId !== row.id) continue;
    grouped.set(point.scoreOnSubjectId, [
      ...(grouped.get(point.scoreOnSubjectId) ?? []),
      point,
    ]);
  }
  const specials = Array.from(grouped.entries()).flatMap(([itemId, value]) => {
    const item = items.find((s) => s.id === itemId);
    if (!item) return [];
    const sumRaw = value.reduce((sum, point) => sum + point.score, 0);
    let total = sumRaw;
    const max = item.maxScore ?? 100;
    if (item.weight !== null) {
      total = max ? (Math.min(sumRaw, max) / max) * item.weight : 0;
    }
    return [{ item, title: `SPEICAL: ${value[0].title}`, total }];
  });

  const totalScore =
    marked.reduce((sum, m) => sum + m.pureScore, 0) +
    specials.reduce((sum, s) => sum + s.total, 0);
  const maxScore =
    assignments.reduce((sum, a) => sum + (a.weight ? a.weight : a.maxScore), 0) +
    specials
      .filter((s) => s.item.weight !== 0)
      .reduce(
        (sum, s) => sum + ((s.item.weight ? s.item.weight : s.item.maxScore) ?? 0),
        0,
      );

  return {
    schoolName: store.school.title,
    reportTitle: "Student Report",
    studentInfo: {
      name: `${row.title}${row.firstName} ${row.lastName}`,
      imageURL: row.photo,
      class: classroom ? `${classroom.level} : ${classroom.title}` : "",
    },
    courseInfo: {
      subject: subject?.title ?? "",
      description: subject?.description ?? "",
      educationYear: subject?.educationYear ?? "",
    },
    teachers: {
      homeroom,
      instructor: store.teacherOnSubjects
        .filter((teacher) => teacher.subjectId === row.subjectId)
        .map((teacher) => ({
          name: `${teacher.firstName} ${teacher.lastName}`,
          imageURL: teacher.photo,
          email: teacher.email,
        })),
    },
    attendance: {
      status: "ผ่าน",
      totalHours,
      summary: Array.from(counts.entries()).map(([status, value]) => ({
        status,
        value,
      })),
    },
    academicPerformance: {
      overallGrade: assignGrade(totalScore, grade?.gradeRules ?? null),
      overallScore: totalScore,
      // The server sends a number here although the client type says string.
      maxScore: maxScore as unknown as string,
      assessments: [
        ...marked.map(({ assignment, pureScore }) => ({
          item: assignment.title,
          score: pureScore,
          weight: assignment.weight,
          maxScore: assignment.weight
            ? assignment.weight.toFixed(2)
            : assignment.maxScore.toFixed(2),
        })),
        ...specials.map((s) => ({
          item: s.title,
          score: s.total,
          weight: s.item.weight,
          maxScore: s.item.maxScore !== null ? s.item.maxScore.toFixed(2) : "-",
        })),
      ],
    },
    skillAssessment: { title: "สรุปผลทักษะจากรายวิชา", skills: [] },
    recommendations: "",
    signatureFields: { position: "Director", name: homeroom },
  };
}

function gradeSummary(
  store: DemoStore,
  classId: string,
  educationYear: string | undefined,
): ResponseGetGradeSummaryOnClassroomService {
  const subjects = store.subjects.filter(
    (s) => s.classId === classId && (!educationYear || s.educationYear === educationYear),
  );
  return subjects.map((subject) => {
    const published = new Map(
      store.assignments
        .filter((a) => a.subjectId === subject.id && a.status === "Published")
        .map((a) => [a.id, a]),
    );
    const students = new Map<
      string,
      ResponseGetGradeSummaryOnClassroomService[number]["students"][number]
    >();
    for (const work of store.studentOnAssignments) {
      if (work.subjectId !== subject.id || !work.isAssigned) continue;
      const assignment = published.get(work.assignmentId);
      if (!assignment) continue;
      let score = work.score || 0;
      if (assignment.weight && assignment.maxScore) {
        score = (score / assignment.maxScore) * assignment.weight;
      }
      const known = students.get(work.studentId);
      if (known) {
        known.totalScore += score;
      } else {
        students.set(work.studentId, {
          id: work.studentId,
          title: work.title,
          firstName: work.firstName,
          lastName: work.lastName,
          totalScore: score,
          assignmentId: work.assignmentId,
        });
      }
    }
    return { ...subject, students: Array.from(students.values()) };
  });
}

export function registerGradesAndReportsRoutes(route: RouteFn): void {
  // services/assignments.ts ExportAssignmentService (the Grade tab's Export
  // button) stays unavailable. Registered on purpose: without it the path
  // "/v1/assignments/export-excel" would match a "/v1/assignments/:id" read.
  route("GET", "/v1/assignments/export-excel", () => unavailable());

  // services/assignments.ts GetOverviewAssignmentService (the Grade table)
  route("GET", "/v1/assignments/subject/:subjectId/overview", (_req, params, store) => {
    if (!store.subjects.some((s) => s.id === params.subjectId)) {
      return notFound(SUBJECT_NOT_FOUND);
    }
    return ok(overview(store, params.subjectId));
  });

  // services/student-on-subjects.ts GetStudentOnSubjectReportService (the
  // report page behind each row of the Grade table)
  route("GET", "/v1/student-on-subjects/:studentOnSubjectId/report", (_req, params, store) => {
    const data = report(store, params.studentOnSubjectId);
    return data ? ok(data) : notFound(STUDENT_ON_SUBJECT_NOT_FOUND);
  });

  // services/class.ts GetGradeSummaryOnClassroomService (classroom page)
  route("GET", "/v1/classes/:classId/grade-summary", (req, params, store) => {
    if (!store.classrooms.some((c) => c.id === params.classId)) {
      return notFound(CLASS_NOT_FOUND);
    }
    return ok(gradeSummary(store, params.classId, req.query.educationYear));
  });

  // services/grade.ts CreateGradeService: only for a subject with no grade
  // record (GradeSetting calls it when the overview's grade is null).
  route("POST", "/v1/grades", (req, _params, store) => {
    const body = bodyOf<RequestCreateGradeService>(req.body);
    const errors = gradeRangeDtoErrors(body.gradeRanges, "gradeRanges");
    if (typeof body.subjectId !== "string" || !MONGO_ID.test(body.subjectId)) {
      errors.unshift("subjectId must be a mongodb id");
    }
    if (errors.length > 0) return validationError(errors);

    const subject = store.subjects.find((s) => s.id === body.subjectId);
    if (!subject) return notFound(SUBJECT_NOT_FOUND);
    if (subject.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
    const ranges = cleanRules(body.gradeRanges as unknown[]);
    const problem = gradeRangesProblem(ranges);
    if (problem) return badRequest(problem);
    // GradeRange.subjectId is unique: a second create fails in the database.
    if (store.grades.some((g) => g.subjectId === subject.id)) return serverError();

    const now = timestamp();
    const grade: Grade = {
      id: newDemoId(),
      createAt: now,
      updateAt: now,
      gradeRules: ranges,
      subjectId: subject.id,
      schoolId: subject.schoolId,
    };
    store.grades.push(grade);
    return created(grade);
  });

  // services/grade.ts UpdateGradeService: GradeSetting's Update button.
  route("PATCH", "/v1/grades", (req, _params, store) => {
    const dto = bodyOf<RequestUpdateGradeService>(req.body);
    const query = bodyOf<RequestUpdateGradeService["query"]>(dto.query);
    const body = bodyOf<RequestUpdateGradeService["body"]>(dto.body);
    const errors: string[] = [];
    if (typeof query.gradeRangeId !== "string" || !MONGO_ID.test(query.gradeRangeId)) {
      errors.push("query.gradeRangeId must be a mongodb id");
    }
    errors.push(...gradeRangeDtoErrors(body.gradeRanges, "body.gradeRanges"));
    if (errors.length > 0) return validationError(errors);

    const grade = store.grades.find((g) => g.id === query.gradeRangeId);
    if (!grade) return notFound(GRADE_RANGE_NOT_FOUND);
    const subject = store.subjects.find((s) => s.id === grade.subjectId);
    if (!subject) return notFound(SUBJECT_NOT_FOUND);
    if (subject.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
    const ranges = cleanRules(body.gradeRanges as unknown[]);
    const problem = gradeRangesProblem(ranges);
    if (problem) return badRequest(problem);

    grade.gradeRules = ranges;
    grade.updateAt = timestamp();
    return ok(grade);
  });
}
