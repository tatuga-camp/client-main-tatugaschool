/** Pure helpers for the teacher's Play scene (live score list and countdown). */
import type { LiveScores } from "../../interfaces/LiveQuiz";

/** How often the page sends `play:time` again while the phase has not moved. */
export const TIME_UP_RESEND_MS = 2000;

/**
 * Time left until a TIME game's `endsAt`, on the server clock (`offset` =
 * serverNow - clientNow). The label is mm:ss, rounded up to whole seconds so
 * it reads 00:00 only once the time is really up. Null without a time target.
 */
export function countdown(
  endsAt: number | null | undefined,
  nowMs: number,
  offset: number,
): { msLeft: number; label: string } | null {
  if (endsAt === null || endsAt === undefined) return null;
  const msLeft = Math.max(0, endsAt - (nowMs + offset));
  const total = Math.ceil(msLeft / 1000);
  const mm = String(Math.floor(total / 60)).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");
  return { msLeft, label: `${mm}:${ss}` };
}

/** How far a row's bar fills towards a POINTS target (0-100), or null without one. */
export function barPercent(
  score: number,
  endPoints: number | null | undefined,
): number | null {
  if (!endPoints || endPoints <= 0) return null;
  return Math.min(100, Math.max(0, (score / endPoints) * 100));
}

/**
 * Players not in the list ("+ N more"). 0 before the first score list: the
 * scene shows its waiting line then, not a count under an empty list.
 */
export function moreCount(scores: Pick<LiveScores, "top" | "playerCount"> | null): number {
  if (!scores) return 0;
  return Math.max(0, scores.playerCount - scores.top.length);
}

/** Send `play:time` once the countdown is at 0, then again every 2 s. */
export function shouldSendTimeUp(
  msLeft: number,
  lastSentAt: number | null,
  nowMs: number,
): boolean {
  if (msLeft > 0) return false;
  return lastSentAt === null || nowMs - lastSentAt >= TIME_UP_RESEND_MS;
}
