// The demo school: read it and its members. Editing it is not part of the demo.

// Type-only: the services load axios and the API client at run time.
import type { ResponseMemberOnSchoolService } from "../../../services/member-on-school";
import type { ResponseGetSchoolService } from "../../../services/schools";
import type { RouteFn } from "../router";
import { forbidden, notFound, NOT_A_MEMBER, ok, unavailable } from "../responses";

export function registerSchoolRoutes(route: RouteFn): void {
  // services/schools.ts GetSchoolByIdService
  route("GET", "/v1/schools/:schoolId", (_req, params, store) => {
    if (params.schoolId !== store.school.id) {
      return notFound("School not found");
    }
    const data: ResponseGetSchoolService = {
      ...store.school,
      user: store.user,
      totalClass: store.classrooms.length,
      totalSubject: store.subjects.length,
      totalTeacher: store.members.length,
    };
    return ok(data);
  });

  // services/schools.ts UpdateSchoolService
  route("PATCH", "/v1/schools", () => unavailable());

  // services/member-on-school.ts GetMembersBySchoolIdService
  route(
    "GET",
    "/v1/member-on-schools/school/:schoolId",
    (_req, params, store) => {
      if (params.schoolId !== store.school.id) return forbidden(NOT_A_MEMBER);
      const data: ResponseMemberOnSchoolService[] = store.members;
      return ok(data);
    },
  );
}
