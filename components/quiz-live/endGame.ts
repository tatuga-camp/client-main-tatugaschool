import type { LiveFinal, LiveState } from "../../interfaces/LiveQuiz";
import { savesGrades } from "./liveSetup";

/**
 * What ending the game must ask the teacher (design 6.5). "SUBJECT" below means
 * a game that saves grades (class game that ends once); a repeating game never asks.
 * At the final screen: 'ask-save' for a SUBJECT game whose scores are not
 * saved (a question was skipped, or the grade write failed), else 'none'.
 * Before it: 'ask-save' for a SUBJECT game with at least one question
 * revealed; otherwise 'confirm-only'.
 */
export function endPrompt(
  s: LiveState,
  playedQuestions: number,
  final: LiveFinal | null = null,
): "none" | "ask-save" | "confirm-only" {
  if (s.phase === "final") {
    return savesGrades(s.settings) && !final?.gradesSaved ? "ask-save" : "none";
  }
  if (savesGrades(s.settings) && s.phase !== "lobby" && playedQuestions >= 1) {
    return "ask-save";
  }
  return "confirm-only";
}

/**
 * The final screen offers "Save scores to the Grade table": a class game at
 * final whose scores did not go to the Grade table. After the teacher asked to
 * save (`saveAsked`) and the grade write failed, the game stays at ended and
 * the button stays, so `end` with save can be sent again.
 */
export function canSaveAtFinal(
  s: LiveState,
  final: LiveFinal | null,
  saveAsked = false,
): boolean {
  if (!savesGrades(s.settings) || !final || final.gradesSaved) return false;
  return s.phase === "final" || (s.phase === "ended" && saveAsked);
}

/**
 * The first state a host page sees after loading is a class game at ended:
 * the server keeps such a game only when a save was asked for and failed
 * (LiveQuizService.active), so a reload treats the save as already asked and
 * offers the retry. A game ended with Don't save is removed, never loaded.
 */
export function failedSaveOnLoad(first: Pick<LiveState, "phase" | "settings">): boolean {
  return first.phase === "ended" && savesGrades(first.settings);
}

/**
 * Questions whose answer has been revealed so far. Not meaningful at final,
 * where it returns the total even when questions were skipped.
 */
export function playedQuestions(s: LiveState): number {
  if (s.questionIndex < 0) return 0;
  return s.phase === "reveal" || s.phase === "board" || s.phase === "final"
    ? s.questionIndex + 1
    : s.questionIndex;
}

/**
 * Whether the end question can be asked yet. At final the server sends
 * `final` (with gradesSaved) just after `state`; asking before it lands would
 * offer to save scores that are already saved.
 */
export function readyToAskEnd(s: LiveState | null, final: LiveFinal | null): boolean {
  if (!s) return false;
  return s.phase !== "final" || final !== null;
}

/**
 * Whether a game found by the `active` route still needs Continue or End. The
 * route also returns a game sitting on its final screen (kept until the host
 * ends it or it expires); that game is over, and a new one may start.
 */
export function gameStillOpen(s: Pick<LiveState, "phase">): boolean {
  return s.phase !== "final" && s.phase !== "ended";
}
