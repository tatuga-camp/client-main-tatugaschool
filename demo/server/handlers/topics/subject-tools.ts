// Fake-server routes owned by topic "subject-tools". Registered after
// readOnly.ts (demo/server/router.ts), so a pattern registered here replaces
// the read-only one. Routes are global: they answer in every topic's demo.
//
// The tools of this topic (the wheel and the other pickers, Bingo, the
// stopwatch) are client-side popups. The real server has no endpoint for any
// of them: Bingo cards, the picked pool and the timer live in the browser,
// and the roster they draw from is GET /v1/student-on-subjects/subject/
// :subjectId, which topic 1's handlers/subject.ts already answers from the
// store. Giving the picked student points goes through score routes owned by
// "give-points". So this topic registers nothing;
// demo/topics/subject-tools.test.ts pins the reads the tools depend on.

import type { RouteFn } from "../../router";

export function registerSubjectToolsRoutes(_route: RouteFn): void {
  // No routes: see above.
}
