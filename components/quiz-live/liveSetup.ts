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

export type CreateLiveError =
  | "empty"
  | "needs-published"
  | "already-running"
  | "locked"
  | "archived";

/**
 * The server's known refusals of POST v1/live-quiz, or null for anything else.
 * A class game in a locked or archived subject is refused with the 403
 * messages every other write in that subject gets.
 */
export function createLiveError(error: unknown): CreateLiveError | null {
  const message = (error as { message?: unknown } | null | undefined)?.message;
  switch (message) {
    case "LIVE_QUIZ_EMPTY":
      return "empty";
    case "LIVE_NEEDS_PUBLISHED":
      return "needs-published";
    case "LIVE_ALREADY_RUNNING":
      return "already-running";
    case "Subject is locked. Cannot make any changes!":
      return "locked";
    case "Subject is archived. It is read-only.":
      return "archived";
    default:
      return null;
  }
}
