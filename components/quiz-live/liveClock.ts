import type { LiveStanding, LiveState } from "../../interfaces/LiveQuiz";

/** serverNow - clientNow: add it to a client time to get server time. */
export function clockOffset(serverNow: number, clientNow: number): number {
  return serverNow - clientNow;
}

/** Milliseconds left until the deadline, never below 0. */
export function remainingMs(
  deadlineAt: number | null,
  offset: number,
  clientNow: number,
): number {
  if (deadlineAt === null) return 0;
  return Math.max(0, deadlineAt - (clientNow + offset));
}

/**
 * The server still takes answers this long after the deadline, for network
 * delay (spec 6.2). The host waits it out before closing a timed-out question.
 */
export const LIVE_LATE_GRACE_MS = 500;

/** True once the deadline plus the late grace has passed on the server clock. */
export function graceOver(
  deadlineAt: number | null,
  offset: number,
  clientNow: number,
): boolean {
  if (deadlineAt === null) return false;
  return clientNow + offset - deadlineAt >= LIVE_LATE_GRACE_MS;
}

/**
 * Every connected player has answered the current question (design 6.2), so
 * the question can close early. Both numbers come from the server's `state`:
 * `waitingCount` is the connected, not-removed players with no answer yet, so
 * a phone that dropped never holds the question open. At least one answer is
 * needed, so a room whose phones have all dropped waits for the timer.
 */
export function everyoneAnswered(waitingCount: number, answeredCount: number): boolean {
  return waitingCount === 0 && answeredCount > 0;
}

/** Players present in both lists whose place changed. */
export function placeMoves(
  before: LiveStanding[],
  after: LiveStanding[],
): { playerId: string; from: number; to: number }[] {
  const was = new Map(before.map((s) => [s.playerId, s.place]));
  const moves: { playerId: string; from: number; to: number }[] = [];
  for (const s of after) {
    const from = was.get(s.playerId);
    if (from !== undefined && from !== s.place) {
      moves.push({ playerId: s.playerId, from, to: s.place });
    }
  }
  return moves;
}

export type TargetLabel =
  | { kind: "points"; points: number }
  | { kind: "time"; msLeft: number }
  | { kind: "last" };

/**
 * The pill of a repeating game's top bar: the point target, the time left, or
 * "last round" once the time is past. Null for a game that ends once, and for
 * a TIME game that has not started (no `endsAt` yet).
 */
export function targetLabel(
  state: Pick<LiveState, "settings" | "endsAt">,
  nowMs: number,
  offset: number,
): TargetLabel | null {
  const { end, endPoints } = state.settings;
  if (end === "POINTS") {
    return typeof endPoints === "number" ? { kind: "points", points: endPoints } : null;
  }
  if (end === "TIME") {
    if (typeof state.endsAt !== "number") return null;
    const msLeft = state.endsAt - (nowMs + offset);
    return msLeft > 0 ? { kind: "time", msLeft } : { kind: "last" };
  }
  return null;
}
