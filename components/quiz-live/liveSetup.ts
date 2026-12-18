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

/** A Play game: student-paced, ends by time or points, never saves grades. */
export function isPlay(s: Pick<LiveSettings, "style">): boolean {
  return s.style === "PLAY";
}

/** Same rule as the server: only a class game in Classic style saves grades. */
export function savesGrades(s: LiveSettings): boolean {
  return s.access === "SUBJECT" && !isPlay(s);
}

/** The Classic-only choices Play overrides (switches forced on and locked). */
export type ClassicChoices = Pick<LiveSettings, "speedBonus" | "questionOnPhones">;

/**
 * Switch the game style. Play forces the speed bonus and the question on
 * phones on and starts with the time end (10 minutes). Classic clears the end
 * fields; leaving Play for Classic puts back the teacher's own Classic
 * choices (`classic`), which the sheet keeps while Play has the switches.
 */
export function withStyle(
  s: LiveSettings,
  style: LiveStyle,
  classic: ClassicChoices = s,
): LiveSettings {
  if (style === "CLASSIC") {
    const back = s.style === "PLAY" ? classic : s;
    return {
      ...s,
      style,
      speedBonus: back.speedBonus,
      questionOnPhones: back.questionOnPhones,
      end: null,
      endMinutes: null,
      endPoints: null,
    };
  }
  return withEnd(
    { ...s, style, speedBonus: true, questionOnPhones: true },
    s.end ?? "TIME",
  );
}

/** Choose how a Play game ends; the field of the other end is cleared. */
export function withEnd(s: LiveSettings, end: LiveEnd): LiveSettings {
  if (!isPlay(s)) {
    return { ...s, end: null, endMinutes: null, endPoints: null };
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

/** The note the setup sheet shows under the Play choices, if any. */
export function setupNote(s: LiveSettings): "not-saved" | null {
  return isPlay(s) ? "not-saved" : null;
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
