import type {
  LiveAccess,
  LiveEnd,
  LiveEndMinutes,
  LiveEndPoints,
  LiveSeconds,
  LiveSettings,
  LiveStyle,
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

export const LIVE_END_MINUTES: LiveEndMinutes[] = [5, 10, 15, 20];
export const LIVE_END_POINTS: LiveEndPoints[] = [3000, 5000, 10000];
const DEFAULT_END_MINUTES: LiveEndMinutes = 10;
const DEFAULT_END_POINTS: LiveEndPoints = 5000;

/** A game that ends only when its time or point target is reached. */
export function repeats(s: LiveSettings): boolean {
  return s.end === "TIME" || s.end === "POINTS";
}

/** Same rule as the server: only a class game that ends once saves grades. */
export function savesGrades(s: LiveSettings): boolean {
  return s.access === "SUBJECT" && !repeats(s);
}

/**
 * Switch the game style; Play forces the speed bonus, Classic resets the end.
 * `classicSpeedBonus` is the teacher's own Classic choice of the speed bonus,
 * which Play overrides (switch forced on and locked): leaving Play for
 * Classic puts that choice back.
 */
export function withStyle(
  s: LiveSettings,
  style: LiveStyle,
  classicSpeedBonus: boolean = s.speedBonus,
): LiveSettings {
  if (style === "CLASSIC") {
    const speedBonus = s.style === "PLAY" ? classicSpeedBonus : s.speedBonus;
    return {
      ...s,
      style,
      speedBonus,
      end: "ONCE",
      endMinutes: null,
      endPoints: null,
    };
  }
  const end: LiveEnd = s.end ?? "ONCE";
  return withEnd({ ...s, style, speedBonus: true, end }, end);
}

/** Choose how a Play game ends; the field of the other ends is cleared. */
export function withEnd(s: LiveSettings, end: LiveEnd): LiveSettings {
  if (s.style !== "PLAY") {
    return { ...s, end: "ONCE", endMinutes: null, endPoints: null };
  }
  return {
    ...s,
    end,
    endMinutes:
      end === "TIME"
        ? LIVE_END_MINUTES.find((m) => m === s.endMinutes) ??
          DEFAULT_END_MINUTES
        : null,
    endPoints:
      end === "POINTS"
        ? LIVE_END_POINTS.find((p) => p === s.endPoints) ?? DEFAULT_END_POINTS
        : null,
  };
}

/**
 * The pass percent for the self-study note on the setup sheet, or null when
 * the note must not show: only a game that saves grades can count a live
 * score as handed in, and only a quiz with a pass percent has self-study.
 */
export function selfStudyNotePercent(
  s: LiveSettings,
  quiz: Pick<QuizSettings, "passPercent"> | null | undefined,
): number | null {
  const percent = quiz?.passPercent;
  return savesGrades(s) && typeof percent === "number" ? percent : null;
}

/** Which note the setup sheet shows under the Play choices, if any. */
export function setupNote(s: LiveSettings): "play-grades" | "not-saved" | null {
  if (s.style !== "PLAY") return null;
  if (repeats(s)) return "not-saved";
  return s.access === "SUBJECT" ? "play-grades" : null;
}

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
