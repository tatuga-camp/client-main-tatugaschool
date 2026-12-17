// Classrooms of the demo school. Mirrors server src/class/class.service.ts.

import type { Classroom } from "../../../interfaces";
// Type-only: the services load axios and the API client at run time.
import type {
  RequestCreateClassService,
  RequestReorderClassesService,
  RequestUpdateClassService,
  ResponseGetClassByIdService,
  ResponseGetClassesBySchoolIdService,
} from "../../../services/class";
import { retireDemoIds } from "../../store";
import type { DemoStore } from "../../store";
import type { RouteFn } from "../router";
import {
  bodyOf,
  created,
  forbidden,
  newDemoId,
  nextOrder,
  notFound,
  NOT_A_MEMBER,
  ok,
  pick,
  timestamp,
} from "../responses";
import { removeSubject } from "./subject";

const CLASS_NOT_FOUND = "Class not found";

function findClassroom(store: DemoStore, classId: string | undefined) {
  return store.classrooms.find((classroom) => classroom.id === classId);
}

export function registerClassroomRoutes(route: RouteFn): void {
  // services/class.ts CreateClassService
  route("POST", "/v1/classes", (req, _params, store) => {
    const body = bodyOf<RequestCreateClassService>(req.body);
    if (body.schoolId !== store.school.id) return forbidden(NOT_A_MEMBER);
    if (store.school.limitClassNumber < store.classrooms.length + 1) {
      return forbidden("Class number has reached the limit");
    }
    const now = timestamp();
    const data: Classroom = {
      id: newDemoId(),
      createAt: now,
      updateAt: now,
      title: String(body.title ?? ""),
      level: String(body.level ?? ""),
      description: body.description ?? "",
      isAchieved: false,
      order: nextOrder(store.classrooms),
      userId: store.user.id,
      schoolId: store.school.id,
    };
    store.classrooms.push(data);
    return created(data);
  });

  // services/class.ts GetClassesBySchoolIdService
  route("GET", "/v1/classes/school/:schoolId", (req, params, store) => {
    if (params.schoolId !== store.school.id) return forbidden(NOT_A_MEMBER);
    const isAchieved = req.query.isAchieved;
    const data: ResponseGetClassesBySchoolIdService = store.classrooms
      .filter(
        (classroom) =>
          isAchieved === undefined ||
          String(classroom.isAchieved === true) === isAchieved,
      )
      .map((classroom) => ({
        ...classroom,
        studentNumbers: store.students.filter(
          (student) => student.classId === classroom.id,
        ).length,
        creator:
          classroom.userId === store.user.id ? store.user : null,
      }));
    return ok(data);
  });

  // services/class.ts ReorderClassesService (fixed path, wins over /:classId)
  route("PATCH", "/v1/classes/reorder", (req, _params, store) => {
    const { classIds = [] } = bodyOf<RequestReorderClassesService>(req.body);
    if (!findClassroom(store, classIds[0])) return notFound(CLASS_NOT_FOUND);
    const data: Classroom[] = [];
    classIds.forEach((classId, index) => {
      const classroom = findClassroom(store, classId);
      if (!classroom) return;
      classroom.order = index + 1;
      classroom.updateAt = timestamp();
      data.push(classroom);
    });
    return ok(data);
  });

  // services/class.ts GetClassByIdService
  route("GET", "/v1/classes/:classId", (_req, params, store) => {
    const classroom = findClassroom(store, params.classId);
    if (!classroom) return notFound(CLASS_NOT_FOUND);
    const data: ResponseGetClassByIdService = {
      ...classroom,
      students: store.students.filter(
        (student) => student.classId === classroom.id,
      ),
    };
    return ok(data);
  });

  // services/class.ts UpdateClassService. Archiving also archives its subjects.
  route("PATCH", "/v1/classes", (req, _params, store) => {
    const input = bodyOf<RequestUpdateClassService>(req.body);
    const classroom = findClassroom(store, input.query?.classId);
    if (!classroom) return notFound(CLASS_NOT_FOUND);
    const changes = pick(input.body, [
      "title",
      "description",
      "level",
      "isAchieved",
      "isProfileLocked",
    ]);
    if (
      changes.isAchieved !== undefined &&
      changes.isAchieved !== (classroom.isAchieved === true)
    ) {
      for (const subject of store.subjects) {
        if (subject.classId === classroom.id) {
          subject.isAchieved = changes.isAchieved;
        }
      }
    }
    Object.assign(classroom, changes, { updateAt: timestamp() });
    const data: Classroom = classroom;
    return ok(data);
  });

  // services/class.ts DeleteClassService: takes its students and subjects with it.
  route("DELETE", "/v1/classes/:classId", (_req, params, store) => {
    const classroom = findClassroom(store, params.classId);
    if (!classroom) return notFound(CLASS_NOT_FOUND);
    for (const subject of store.subjects.filter(
      (s) => s.classId === classroom.id,
    )) {
      removeSubject(store, subject.id);
    }
    store.students = store.students.filter(
      (student) => student.classId !== classroom.id,
    );
    store.studentOnSubjects = store.studentOnSubjects.filter(
      (row) => row.classId !== classroom.id,
    );
    store.classrooms = store.classrooms.filter((c) => c.id !== classroom.id);
    retireDemoIds(store, [classroom.id]);
    const data: Classroom = classroom;
    return ok(data);
  });
}
