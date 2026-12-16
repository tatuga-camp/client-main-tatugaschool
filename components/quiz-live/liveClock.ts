import type { LivePlayer, LiveStanding } from "../../interfaces/LiveQuiz";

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

/** Every connected player has answered (and at least one is connected). */
export function everyoneAnswered(players: LivePlayer[], answeredCount: number): boolean {
  const connected = players.filter((p) => p.connected).length;
  return connected > 0 && answeredCount >= connected;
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
