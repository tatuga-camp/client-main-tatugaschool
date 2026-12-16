import type { LiveState } from "../../interfaces/LiveQuiz";

/**
 * What ending the game must ask the teacher.
 * 'none' at the final screen; 'ask-save' for a SUBJECT game ended before the
 * final with at least one question revealed; otherwise 'confirm-only'.
 */
export function endPrompt(
  s: LiveState,
  playedQuestions: number,
): "none" | "ask-save" | "confirm-only" {
  if (s.phase === "final") return "none";
  if (s.settings.access === "SUBJECT" && s.phase !== "lobby" && playedQuestions >= 1) {
    return "ask-save";
  }
  return "confirm-only";
}

/** Questions whose answer has been revealed so far. */
export function playedQuestions(s: LiveState): number {
  if (s.questionIndex < 0) return 0;
  return s.phase === "reveal" || s.phase === "board" || s.phase === "final"
    ? s.questionIndex + 1
    : s.questionIndex;
}
