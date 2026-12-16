import type {
  LiveAccess,
  LiveSeconds,
  LiveSettings,
} from "../../interfaces/LiveQuiz";
import type { QuizSettings } from "../../interfaces/Quiz";

export const DEFAULT_LIVE_SETTINGS: LiveSettings = {
  access: "SUBJECT",
  questionOnPhones: true,
  speedBonus: true,
  sound: true,
  secondsPerQuestion: 20,
  style: "CLASSIC",
};

export const LIVE_SECONDS: LiveSeconds[] = [10, 20, 30, 60, 90];

export type PlayLiveBlock =
  | "empty"
  | "needs-published"
  | "archived"
  | "generating";

/** Why Play live cannot start now, or null when it can (spec 6.1). */
export function playLiveBlock(i: {
  questionCount: number;
  published: boolean;
  access: LiveAccess;
  archived: boolean;
  generating: boolean;
}): PlayLiveBlock | null {
  if (i.archived) return "archived";
  if (i.generating) return "generating";
  if (i.questionCount === 0) return "empty";
  if (!i.published && i.access === "SUBJECT") return "needs-published";
  return null;
}

/**
 * True when one of the quiz's own settings would have hidden something that a
 * live game always shows: test mode, answers hidden, or score hidden.
 */
export function hiddenByLive(
  quiz: QuizSettings,
  allowStudentViewScore: boolean,
): boolean {
  return (
    quiz.testMode || !quiz.showAnswersAfterSubmit || !allowStudentViewScore
  );
}
