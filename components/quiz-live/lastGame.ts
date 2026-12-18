import type { LiveAccess } from "../../interfaces/LiveQuiz";

/**
 * The last game this tab hosted for a quiz, kept in sessionStorage so a
 * reload on the final screen (when the game is no longer "active") can still
 * show its results from GET v1/live-quiz/:gameId/results.
 */
export type LastLiveGame = { gameId: string; title: string; access: LiveAccess;
  /** A TIME or POINTS game: its scores are not in the Grade table. */
  repeating?: boolean;
};

export function lastGameKey(assignmentId: string): string {
  return `live-quiz:last:${assignmentId}`;
}

export function parseLastGame(raw: string | null): LastLiveGame | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<LastLiveGame> | null;
    if (
      !v ||
      typeof v.gameId !== "string" ||
      !v.gameId ||
      typeof v.title !== "string" ||
      (v.access !== "SUBJECT" && v.access !== "PUBLIC")
    ) {
      return null;
    }
    return {
      gameId: v.gameId,
      title: v.title,
      access: v.access,
      ...(v.repeating === true ? { repeating: true } : {}),
    };
  } catch {
    return null;
  }
}

export function readLastGame(assignmentId: string): LastLiveGame | null {
  try {
    return parseLastGame(window.sessionStorage.getItem(lastGameKey(assignmentId)));
  } catch {
    return null;
  }
}

export function writeLastGame(assignmentId: string, game: LastLiveGame): void {
  try {
    window.sessionStorage.setItem(lastGameKey(assignmentId), JSON.stringify(game));
  } catch {
    // Storage may be full or blocked: the reload fallback is a nicety.
  }
}
