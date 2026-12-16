import type { LiveStanding } from "../../interfaces/LiveQuiz";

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
