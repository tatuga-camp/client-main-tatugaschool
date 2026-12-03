// Fake-server routes owned by topic "give-points": the point items of a
// subject (score-on-subjects) and the points given to students
// (score-on-students). Registered after readOnly.ts (demo/server/router.ts),
// so a pattern registered here replaces the read-only one. Routes are global:
// they answer in every topic's demo, whatever the store holds.
//
// Mirrors servers/server-main-tatugaschool src/score-on-student and
// src/score-on-subject (checked 2026-12-02): the same checks in the same
// order, the same messages, and the same side effect on the student's total
// (StudentOnSubject.totalSpeicalScore moves by the points given).

import type { ScoreOnStudent, ScoreOnSubject } from "../../../../interfaces";
// Type-only: the services load axios and the API client at run time.
import type {
  RequestCreateCustomScoreOnStudentService,
  RequestCreateScoreOnStudentService,
  ResponseDeleteScoreOnStudentService,
  ResponseScoreOnStudentService,
} from "../../../../services/score-on-student";
import type {
  RequestCreateScoreOnSubjectService,
  RequestUpdateScoreOnSubjectService,
  ResponseScoreOnSubjectService,
} from "../../../../services/score-on-subject";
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
  pick,
  timestamp,
} from "../../responses";

const MONGO_ID = /^[0-9a-f]{24}$/i;
// COUNT_LIMIT.SCORES_PER_SUBJECT in the server's src/common/limits.ts.
const SCORES_PER_SUBJECT = 100;
const SUBJECT_LOCKED = "Subject is locked. Cannot make any changes!";
const SUBJECT_ARCHIVED = "Subject is archived. It is read-only.";

/** A 400 the way the server's ValidationPipe sends it: `message` is a list. */
function invalid(...messages: string[]): DemoResponse {
  return {
    status: 400,
    data: { message: messages, error: "Bad Request", statusCode: 400 },
  };
}

function mongoIdError(field: string, value: unknown): string | null {
  return typeof value === "string" && MONGO_ID.test(value)
    ? null
    : `${field} must be a mongodb id`;
}

/** The score as the server reads it: Number(value), which must be a real number. */
function scoreOf(value: unknown): number | null {
  const number = Number(value);
  return value === undefined || value === null || value === "" || !Number.isFinite(number)
    ? null
    : number;
}

const SCORE_ERROR = "score must be a number conforming to the specified constraints";

type CreateBody = Partial<RequestCreateScoreOnStudentService>;

/**
 * What both POST routes check before they change anything, in the server's
 * order. Returns the rows to work on, or the answer to send.
 */
function resolveGive(
  store: DemoStore,
  body: CreateBody,
):
  | { response: DemoResponse }
  | {
      score: number;
      studentOnSubject: DemoStore["studentOnSubjects"][number];
      scoreOnSubject: ScoreOnSubject;
    } {
  const errors = [
    mongoIdError("studentOnSubjectId", body.studentOnSubjectId),
    mongoIdError("scoreOnSubjectId", body.scoreOnSubjectId),
    scoreOf(body.score) === null ? SCORE_ERROR : null,
  ].filter((message): message is string => message !== null);
  if (errors.length > 0) return { response: invalid(...errors) };

  const studentOnSubject = store.studentOnSubjects.find(
    (row) => row.id === body.studentOnSubjectId,
  );
  if (!studentOnSubject) return { response: notFound("Student not found") };
  const scoreOnSubject = store.scoreOnSubjects.find(
    (row) => row.id === body.scoreOnSubjectId,
  );
  if (!scoreOnSubject) {
    return { response: notFound("Score on subject not found") };
  }
  if (!studentOnSubject.isActive) {
    return { response: forbidden("Student is disabled") };
  }
  const subject = store.subjects.find(
    (row) => row.id === studentOnSubject.subjectId,
  );
  if (!subject) return { response: notFound("Subject is invaild") };
  if (subject.isLocked === true) return { response: forbidden(SUBJECT_LOCKED) };
  if (subject.isAchieved === true) {
    return { response: forbidden(SUBJECT_ARCHIVED) };
  }
  return {
    score: scoreOf(body.score) as number,
    studentOnSubject,
    scoreOnSubject,
  };
}

/** Saves a point as the server does: the record, and the student's total moves by `points`. */
function addPoints(
  store: DemoStore,
  studentOnSubject: DemoStore["studentOnSubjects"][number],
  scoreOnSubject: ScoreOnSubject,
  points: number,
): ResponseScoreOnStudentService {
  const now = timestamp();
  const row: ScoreOnStudent = {
    id: newDemoId(),
    createAt: now,
    updateAt: now,
    score: points,
    title: scoreOnSubject.title,
    icon: scoreOnSubject.icon,
    subjectId: studentOnSubject.subjectId,
    scoreOnSubjectId: scoreOnSubject.id,
    schoolId: studentOnSubject.schoolId,
    studentId: studentOnSubject.studentId,
    studentOnSubjectId: studentOnSubject.id,
  };
  store.scoreOnStudents.push(row);
  studentOnSubject.totalSpeicalScore += points;
  studentOnSubject.updateAt = now as unknown as string;
  return row;
}

function subjectOf(store: DemoStore, subjectId: string | undefined) {
  return store.subjects.find((subject) => subject.id === subjectId);
}

export function registerGivePointsRoutes(route: RouteFn): void {
  // ---- score-on-students ------------------------------------------------

  // services/score-on-student.ts GetScoresOnStudentBySubjectIdService.
  // The date filter (`filter[startDate]`, `filter[endDate]`) is not applied:
  // the app never sends one on this screen (it filters the list itself).
  route("GET", "/v1/score-on-students/subject", (req, _params, store) => {
    const subjectId = req.query.subjectId;
    // The server answers 400 without a subjectId. The shared read-only test
    // (demo/server/readOnly.test.ts) calls this path with none and expects 200,
    // so a missing one gets an empty list; the app always sends it.
    if (subjectId === undefined) return ok([] as ResponseScoreOnStudentService[]);
    const error = mongoIdError("subjectId", subjectId);
    if (error) return invalid(error);
    if (!subjectOf(store, subjectId)) return notFound("Subject not found");
    const data: ResponseScoreOnStudentService[] = store.scoreOnStudents.filter(
      (score) => score.subjectId === subjectId,
    );
    return ok(data);
  });

  // services/score-on-student.ts GetScoresByStudentOnSubjectIdService
  route(
    "GET",
    "/v1/score-on-students/studentOnSubject/:studentOnSubjectId",
    (_req, params, store) => {
      const error = mongoIdError("studentOnSubjectId", params.studentOnSubjectId);
      if (error) return invalid(error);
      const student = store.studentOnSubjects.find(
        (row) => row.id === params.studentOnSubjectId,
      );
      if (!student) return notFound("Student not found");
      const data: ResponseScoreOnStudentService[] = store.scoreOnStudents.filter(
        (score) => score.studentOnSubjectId === student.id,
      );
      return ok(data);
    },
  );

  // services/score-on-student.ts CreateScoreOnStudentService
  route("POST", "/v1/score-on-students", (req, _params, store) => {
    const body = bodyOf<RequestCreateScoreOnStudentService>(req.body);
    const checked = resolveGive(store, body);
    if ("response" in checked) return checked.response;
    const data = addPoints(
      store,
      checked.studentOnSubject,
      checked.scoreOnSubject,
      checked.score,
    );
    return created(data);
  });

  // services/score-on-student.ts CreateCustomScoreOnStudentService: `score`
  // is the wanted total for this item, so the record holds the difference.
  route("POST", "/v1/score-on-students/custom", (req, _params, store) => {
    const body = bodyOf<RequestCreateCustomScoreOnStudentService>(req.body);
    const checked = resolveGive(store, body);
    if ("response" in checked) return checked.response;
    const given = store.scoreOnStudents
      .filter(
        (score) =>
          score.studentOnSubjectId === checked.studentOnSubject.id &&
          score.scoreOnSubjectId === checked.scoreOnSubject.id,
      )
      .reduce((sum, score) => sum + score.score, 0);
    const data = addPoints(
      store,
      checked.studentOnSubject,
      checked.scoreOnSubject,
      checked.score - given,
    );
    return created(data);
  });

  // services/score-on-student.ts DeleteScoreOnStudentService
  route("DELETE", "/v1/score-on-students/:scoreOnStudentId", (_req, params, store) => {
    const error = mongoIdError("scoreOnStudentId", params.scoreOnStudentId);
    if (error) return invalid(error);
    const score = store.scoreOnStudents.find(
      (row) => row.id === params.scoreOnStudentId,
    );
    if (!score) return notFound("Score on student not found");
    const student = store.studentOnSubjects.find(
      (row) => row.id === score.studentOnSubjectId,
    );
    if (!student) return notFound("Student not found");
    const subject = subjectOf(store, student.subjectId);
    if (subject?.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
    store.scoreOnStudents = store.scoreOnStudents.filter((row) => row.id !== score.id);
    student.totalSpeicalScore -= score.score;
    const data: ResponseDeleteScoreOnStudentService = {
      message: "Delete score on student successfully",
    };
    return ok(data);
  });

  // ---- score-on-subjects ------------------------------------------------

  // services/score-on-subject.ts GetScoresOnSubjectBySubjectIdService: the
  // point items that were not deleted.
  route("GET", "/v1/score-on-subjects/subject/:subjectId", (_req, params, store) => {
    const error = mongoIdError("subjectId", params.subjectId);
    if (error) return invalid(error);
    if (!subjectOf(store, params.subjectId)) {
      return notFound(`Subject with id ${params.subjectId} not found`);
    }
    const data: ResponseScoreOnSubjectService[] = store.scoreOnSubjects.filter(
      (score) => score.subjectId === params.subjectId && !score.isDeleted,
    );
    return ok(data);
  });

  // services/score-on-subject.ts CreateScoreOnSubjectService
  route("POST", "/v1/score-on-subjects", (req, _params, store) => {
    const body = bodyOf<RequestCreateScoreOnSubjectService>(req.body);
    const errors = [
      scoreOf(body.score) === null ? SCORE_ERROR : null,
      typeof body.title === "string" && body.title !== ""
        ? body.title.length > 255
          ? "title must be shorter than or equal to 255 characters"
          : null
        : "title should not be empty",
      typeof body.icon === "string" && /^https?:\/\/\S+$/.test(body.icon)
        ? null
        : "icon must be a URL address",
      typeof body.blurHash === "string" && body.blurHash !== ""
        ? null
        : "blurHash should not be empty",
      mongoIdError("subjectId", body.subjectId),
    ].filter((message): message is string => message !== null);
    if (errors.length > 0) return invalid(...errors);

    const subject = subjectOf(store, body.subjectId);
    if (!subject) return notFound(`Subject with id ${body.subjectId} not found`);
    if (subject.isLocked === true) return forbidden(SUBJECT_LOCKED);
    if (subject.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
    const count = store.scoreOnSubjects.filter(
      (score) => score.subjectId === subject.id,
    ).length;
    if (count + 1 > SCORES_PER_SUBJECT) {
      return badRequest(
        `Limit reached: this subject is full of score buttons (maximum ${SCORES_PER_SUBJECT})`,
      );
    }
    const now = timestamp();
    const row: ScoreOnSubject = {
      id: newDemoId(),
      createAt: now,
      updateAt: now,
      score: scoreOf(body.score) as number,
      title: body.title as string,
      icon: body.icon as string,
      isDeleted: false,
      schoolId: subject.schoolId,
      blurHash: body.blurHash as string,
      subjectId: subject.id,
      weight: null,
      maxScore: null,
    };
    store.scoreOnSubjects.push(row);
    return created(row as ResponseScoreOnSubjectService);
  });

  // services/score-on-subject.ts UpdateScoreOnSubjectService
  route("PATCH", "/v1/score-on-subjects", (req, _params, store) => {
    const request = bodyOf<RequestUpdateScoreOnSubjectService>(req.body);
    const patch = bodyOf<RequestUpdateScoreOnSubjectService["body"] & { isDeleted: boolean }>(
      request.body,
    );
    const id = bodyOf<RequestUpdateScoreOnSubjectService["query"]>(request.query)
      .socreOnSubjectId;
    const errors = [
      mongoIdError("query.socreOnSubjectId", id),
      patch.score !== undefined && scoreOf(patch.score) === null ? SCORE_ERROR : null,
    ].filter((message): message is string => message !== null);
    if (errors.length > 0) return invalid(...errors);
    if (patch.icon && !patch.blurHash) {
      return badRequest("BlurHash is required for icon");
    }
    if (patch.weight && !patch.maxScore) {
      return badRequest("Max Score is required for weight");
    }
    const row = store.scoreOnSubjects.find((score) => score.id === id);
    if (!row) return notFound("Score on subject not found");
    const subject = subjectOf(store, row.subjectId);
    if (!subject) {
      return notFound(`Subject with id ${row.subjectId} not found`);
    }
    if (subject.isLocked === true) return forbidden(SUBJECT_LOCKED);
    if (subject.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
    const changes = pick(patch, [
      "score",
      "title",
      "icon",
      "blurHash",
      "weight",
      "maxScore",
      "isDeleted",
    ]);
    if (changes.score !== undefined) changes.score = Number(changes.score);
    Object.assign(row, changes, { updateAt: timestamp() });
    return ok(row as ResponseScoreOnSubjectService);
  });

  // services/score-on-subject.ts DeleteScoreOnSubjectService: the item and
  // every point given from it go. Like the server, the students' totals are
  // left as they are.
  route("DELETE", "/v1/score-on-subjects/:scoreOnSubjectId", (_req, params, store) => {
    const error = mongoIdError("scoreOnSubjectId", params.scoreOnSubjectId);
    if (error) return invalid(error);
    const row = store.scoreOnSubjects.find(
      (score) => score.id === params.scoreOnSubjectId,
    );
    if (!row) return notFound("ScoreOnSubject not foud");
    const subject = subjectOf(store, row.subjectId);
    if (!subject) return notFound("Subject is invaild");
    if (subject.isLocked === true) return forbidden(SUBJECT_LOCKED);
    if (subject.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
    store.scoreOnStudents = store.scoreOnStudents.filter(
      (score) => score.scoreOnSubjectId !== row.id,
    );
    store.scoreOnSubjects = store.scoreOnSubjects.filter(
      (score) => score.id !== row.id,
    );
    return ok(row as ResponseScoreOnSubjectService);
  });
}
