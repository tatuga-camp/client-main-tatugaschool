// The app shell: the signed-in user, their schools, notifications.

import type { School, User } from "../../../interfaces";
// Type-only: the services load axios and the API client at run time.
import type { ResponseGetMemberOnScholByUserIdService } from "../../../services/member-on-school";
import type {
  ResponseGetUnreadNotificationService,
  ResponseMarkAllAsReadNotificationService,
  ResponseMarkAsReadNotificationService,
} from "../../../services/notification";
import type { RouteFn } from "../router";
import { ok, unavailable } from "../responses";

export function registerShellRoutes(route: RouteFn): void {
  // services/user.ts GetUserService
  route("GET", "/v1/users/me", (_req, _params, store) => {
    const data: User = store.user;
    return ok(data);
  });

  // services/tawk.ts: support chat needs a real account.
  route("GET", "/v1/users/me/tawk-hash", () => unavailable());

  // services/schools.ts GetSchoolService
  route("GET", "/v1/schools", (_req, _params, store) => {
    const data: School[] = [store.school];
    return ok(data);
  });

  // services/member-on-school.ts GetMemberOnScholByUserIdService
  route("GET", "/v1/member-on-schools/user", (_req, _params, store) => {
    const data: ResponseGetMemberOnScholByUserIdService = store.members
      .filter((member) => member.userId === store.user.id)
      .map((member) => ({ ...member, school: store.school }));
    return ok(data);
  });

  // services/notification.ts: the demo teacher has no notifications.
  route("GET", "/v1/notifications", () => {
    const data: ResponseGetUnreadNotificationService = [];
    return ok(data);
  });
  route("PATCH", "/v1/notifications/mark-as-read", () => {
    const data: ResponseMarkAllAsReadNotificationService = { count: 0 };
    return ok(data);
  });
  route("PATCH", "/v1/notifications/mark-as-read/:id", () => {
    const data: ResponseMarkAsReadNotificationService = { count: 0 };
    return ok(data);
  });
}
