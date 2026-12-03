// Ways out of the demo that existing screens (the profile menu) can call.
//
// The flag is not cleared here. The page being left is still mounted with
// demo data until the browser has unloaded it, and a request fired in that
// gap with the flag already off would go to the real API with demo ids. The
// destination clears it instead: every /auth/* page ends the demo (_app), and
// /demo/exit ends it before going on to the homepage's how-to page.

import { isDemoMode } from "./mode";

/** Ends the demo, then opens the homepage's how-to page. */
export const DEMO_EXIT_PATH = "/demo/exit";

/**
 * Logout pressed inside the demo: there is no session to end, and the real
 * account's cookies must be left exactly as they are. Leaves the demo for the
 * sign-in page with a full page load and returns true. Outside demo mode it
 * does nothing and returns false, so the caller runs its normal logout.
 */
export function demoLogout(): boolean {
  if (!isDemoMode()) return false;
  window.location.href = "/auth/sign-in";
  return true;
}
