// Reads for the pages the guided topic does not touch. They open and show the
// empty state a brand-new Free school would see. Writes on those pages stay
// unregistered, so they answer 501 and the visitor sees "Not available in the
// demo" (see demo/swalGuard.ts).

import type {
  Attendance,
  AttendanceRow,
  GroupOnSubject,
  Rubric,
  SchoolAnalytics,
  ScoreOnStudent,
  ScoreOnSubject,
  StudentOnSubject,
  WordCloud,
  WordCloudSet,
} from "../../../interfaces";
// Type-only: the services load axios and the API client at run time.
import type { ResponseGetAnnouncementsTeacherService } from "../../../services/announcement";
import type { ResponseGetGradeSummaryOnClassroomService } from "../../../services/class";
import type {
  ResponseGetAssignmentsService,
  ResponseGetOverviewAssignmentService,
} from "../../../services/assignments";
import type { ResponseGetAttendanceTablesService } from "../../../services/attendance-table";
import type { ResponseGetStudentOnSubjectReportService } from "../../../services/student-on-subjects";
import type { DemoStore } from "../../store";
import type { DemoResponse, RouteFn } from "../router";
import {
  badRequest,
  forbidden,
  notFound,
  NOT_A_MEMBER,
  ok,
} from "../responses";

const SUBJECT_NOT_FOUND = "Subject not found";
const CLASS_NOT_FOUND = "Class not found";
const STUDENT_NOT_FOUND = "Student not found";
const STUDENT_ON_SUBJECT_NOT_FOUND = "StudentOnSubject is invaild or not found";

/** Runs `answer` only for a subject that is in the store, else 404 like the server. */
function inSubject(
  store: DemoStore,
  subjectId: string | undefined,
  answer: () => DemoResponse,
): DemoResponse {
  if (!store.subjects.some((subject) => subject.id === subjectId)) {
    return notFound(SUBJECT_NOT_FOUND);
  }
  return answer();
}

function inSchool(
  store: DemoStore,
  schoolId: string | undefined,
  answer: () => DemoResponse,
): DemoResponse {
  if (schoolId !== store.school.id) return forbidden(NOT_A_MEMBER);
  return answer();
}

export function registerReadOnlyRoutes(route: RouteFn): void {
  // ---- School menus ----------------------------------------------------

  // services/analytics.ts GetSchoolAnalyticsService: Insights menu.
  route("GET", "/v1/schools/:schoolId/analytics", (req, params, store) =>
    inSchool(store, params.schoolId, () => {
      const data: SchoolAnalytics = {
        schoolId: store.school.id,
        educationYear: req.query.educationYear ?? "",
        generatedAt: new Date().toISOString(),
        source: "on-demand",
        summary: {
          totalStudents: store.students.length,
          atRiskCount: 0,
          highRiskCount: 0,
          mediumRiskCount: 0,
          onTimeSubmissionRate: 0,
          awaitingGradingCount: 0,
          attendanceRate: 0,
          avgScorePercent: 0,
        },
        atRiskStudents: [],
        scoreDistribution: [],
        attendanceOverview: { present: 0, absent: 0, other: 0, rate: 0 },
        classLeaderboard: [],
        subjectLeaderboard: [],
        teacherLeaderboard: [],
      };
      return ok(data);
    }),
  );

  // services/analytics.ts GetStudentInsightDetailService
  route(
    "GET",
    "/v1/schools/:schoolId/analytics/students/:studentId",
    (_req, params, store) =>
      inSchool(store, params.schoolId, () => {
        if (!store.students.some((s) => s.id === params.studentId)) {
          return notFound(STUDENT_NOT_FOUND);
        }
        return ok({ studentId: params.studentId, missingAssignments: [] });
      }),
  );

  // services/teaching-material.ts: the shared library is empty in the demo.
  route("GET", "/v1/teaching-materials/count", () => ok(0));
  route("GET", "/v1/teaching-materials", () => ok([]));

  // services/subscription.ts GetListSubscriptionService: the plan cards are
  // static; with no Stripe products no plan can be bought.
  route("GET", "/v1/subscriptions/products", () => ok([]));

  // ---- Classroom menus -------------------------------------------------

  // services/class.ts GetGradeSummaryOnClassroomService
  route("GET", "/v1/classes/:classId/grade-summary", (req, params, store) => {
    const classroom = store.classrooms.find((c) => c.id === params.classId);
    if (!classroom) return notFound(CLASS_NOT_FOUND);
    const data: ResponseGetGradeSummaryOnClassroomService = store.subjects
      .filter(
        (subject) =>
          subject.classId === classroom.id &&
          (!req.query.educationYear ||
            subject.educationYear === req.query.educationYear),
      )
      .map((subject) => ({ ...subject, students: [] }));
    return ok(data);
  });

  // ---- Student detail --------------------------------------------------

  // services/career.ts GetSuggestCareerService ("Career suggestion" in a
  // roster row's menu). No student in the demo has skill data, and for that
  // the server answers this exact 400 (src/career/career.service.ts), which
  // StudentCareerSuggest.tsx shows as its "not enough data" message.
  route("GET", "/v1/careers/suggest/:studentId", (_req, params, store) => {
    if (!store.students.some((s) => s.id === params.studentId)) {
      return notFound(STUDENT_NOT_FOUND);
    }
    return badRequest("Data is not enough to give a suggestion");
  });

  // services/student-on-subjects.ts GetStudentOnSubjectByStudentService
  route(
    "GET",
    "/v1/student-on-subjects/student/:studentId",
    (_req, params, store) => {
      if (!store.students.some((s) => s.id === params.studentId)) {
        return notFound(STUDENT_NOT_FOUND);
      }
      const data: StudentOnSubject[] = store.studentOnSubjects.filter(
        (row) => row.studentId === params.studentId,
      );
      return ok(data);
    },
  );

  // services/student-on-subjects.ts GetStudentOnSubjectReportService: the
  // report page behind each row of the Grade tab. Built the way the server
  // builds it for a student with no classwork, scores or attendance yet.
  route(
    "GET",
    "/v1/student-on-subjects/:studentOnSubjectId/report",
    (_req, params, store) => {
      const row = store.studentOnSubjects.find(
        (r) => r.id === params.studentOnSubjectId,
      );
      if (!row) return notFound(STUDENT_ON_SUBJECT_NOT_FOUND);
      const subject = store.subjects.find((s) => s.id === row.subjectId);
      const classroom = store.classrooms.find((c) => c.id === row.classId);
      const homeroom =
        classroom?.userId === store.user.id
          ? `${store.user.firstName} ${store.user.lastName}`
          : "No Data No Data";
      const data: ResponseGetStudentOnSubjectReportService = {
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
        attendance: { status: "ผ่าน", totalHours: 0, summary: [] },
        academicPerformance: {
          overallGrade: "0",
          overallScore: 0,
          maxScore: "0",
          assessments: [],
        },
        skillAssessment: { title: "สรุปผลทักษะจากรายวิชา", skills: [] },
        recommendations: "",
        signatureFields: { position: "Director", name: homeroom },
      };
      return ok(data);
    },
  );

  // services/score-on-student.ts GetScoresByStudentOnSubjectIdService
  route(
    "GET",
    "/v1/score-on-students/studentOnSubject/:studentOnSubjectId",
    () => {
      const data: ScoreOnStudent[] = [];
      return ok(data);
    },
  );

  // services/student-on-assignment.ts GetStudentOnAssignmentByStudentIdService
  route("GET", "/v1/student-on-assignments/student/:studentId", () => ok([]));

  // ---- Subject menus and tools -----------------------------------------

  // services/score-on-student.ts GetScoresOnStudentBySubjectIdService
  route("GET", "/v1/score-on-students/subject", () => {
    const data: ScoreOnStudent[] = [];
    return ok(data);
  });

  // services/score-on-subject.ts GetScoresOnSubjectBySubjectIdService: the
  // default point items the subject was created with.
  route(
    "GET",
    "/v1/score-on-subjects/subject/:subjectId",
    (_req, params, store) =>
      inSubject(store, params.subjectId, () => {
        const data: ScoreOnSubject[] = store.scoreOnSubjects.filter(
          (score) => score.subjectId === params.subjectId,
        );
        return ok(data);
      }),
  );

  // services/announcement.ts GetAnnouncementsTeacherService
  route(
    "GET",
    "/v1/announcements/subject/:subjectId/teacher",
    (_req, params, store) =>
      inSubject(store, params.subjectId, () => {
        const data: ResponseGetAnnouncementsTeacherService = [];
        return ok(data);
      }),
  );

  // services/assignments.ts GetAssignmentsBySubjectIdService (Classwork)
  route("GET", "/v1/assignments/subject/:subjectId", (_req, params, store) =>
    inSubject(store, params.subjectId, () => {
      const data: ResponseGetAssignmentsService = [];
      return ok(data);
    }),
  );

  // services/assignments.ts GetOverviewAssignmentService (Grade)
  route(
    "GET",
    "/v1/assignments/subject/:subjectId/overview",
    (_req, params, store) =>
      inSubject(store, params.subjectId, () => {
        const data: ResponseGetOverviewAssignmentService = {
          grade:
            store.grades.find((g) => g.subjectId === params.subjectId) ?? null,
          assignments: [],
          scoreOnSubjects: store.scoreOnSubjects
            .filter((score) => score.subjectId === params.subjectId)
            .map((scoreOnSubject) => ({ scoreOnSubject, students: [] })),
        };
        return ok(data);
      }),
  );

  // services/attendance-table.ts GetAttendanceTablesService (Attendance)
  route(
    "GET",
    "/v1/attendance-tables/subject/:subjectId",
    (_req, params, store) =>
      inSubject(store, params.subjectId, () => {
        const data: ResponseGetAttendanceTablesService =
          store.attendanceTables.filter(
            (table) => table.subjectId === params.subjectId,
          );
        return ok(data);
      }),
  );

  // services/attendance-row.ts GetAttendanceRowByTabelIdService: the default
  // tables have no check-ins yet.
  route(
    "GET",
    "/v1/attendance-rows/attendance-table/:attendanceTableId",
    (_req, params, store) => {
      const known = store.attendanceTables.some(
        (table) => table.id === params.attendanceTableId,
      );
      if (!known) return notFound("Attendance table not found");
      const data: (AttendanceRow & { attendances: Attendance[] })[] = [];
      return ok(data);
    },
  );

  // services/group-on-subject.ts GetGroupOnSubjectsService (group tool)
  route(
    "GET",
    "/v1/group-on-subjects/subject/:subjectId",
    (_req, params, store) =>
      inSubject(store, params.subjectId, () => {
        const data: GroupOnSubject[] = [];
        return ok(data);
      }),
  );

  // services/rubric.ts GetRubricsBySubjectService
  route("GET", "/v1/rubrics/subject/:subjectId", (_req, params, store) =>
    inSubject(store, params.subjectId, () => {
      const data: Rubric[] = [];
      return ok(data);
    }),
  );

  // services/word-cloud-set.ts and services/word-cloud.ts (word cloud tool)
  route(
    "GET",
    "/v1/word-cloud-sets/subject/:subjectId",
    (_req, params, store) =>
      inSubject(store, params.subjectId, () => {
        const data: WordCloudSet[] = [];
        return ok(data);
      }),
  );
  route("GET", "/v1/word-clouds/subject/:subjectId", (_req, params, store) =>
    inSubject(store, params.subjectId, () => {
      const data: WordCloud[] = [];
      return ok(data);
    }),
  );
}
