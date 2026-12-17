import Swal, { SweetAlertOptions } from "sweetalert2";
import { quizLanguage, quizLiveLanguage } from "../../data/languages";
import { ErrorMessages, Language } from "../../interfaces";
import { isQuizLockedError } from "../../utils/quizDraft";
import { isQuizGeneratingError } from "../../utils/quizGeneration";

/** The server's 409 when the quiz is edited while a live game of it is open. */
export function isQuizLiveRunningError(error: unknown): boolean {
  const e = error as
    | { statusCode?: number; message?: unknown }
    | null
    | undefined;
  return !!e && e.statusCode === 409 && e.message === "QUIZ_LIVE_RUNNING";
}

/** Alert options for a failed quiz request. A 409 QUIZ_LOCKED / QUIZ_GENERATING / QUIZ_LIVE_RUNNING gets the localized lock message; anything else (e.g. a 400) shows the server's error and message. */
export function quizErrorAlertOptions(
  error: unknown,
  lang: Language,
): SweetAlertOptions {
  if (isQuizLockedError(error))
    return { title: quizLanguage.lockedBanner(lang), icon: "warning" };
  if (isQuizGeneratingError(error))
    return { title: quizLanguage.generationLocked(lang), icon: "warning" };
  if (isQuizLiveRunningError(error))
    return { title: quizLiveLanguage.editLockedByLive(lang), icon: "warning" };
  const result = error as ErrorMessages | null | undefined;
  return {
    title: result?.error ?? "Error",
    text: result?.message?.toString(),
    icon: "error",
  };
}

/** Error alert for quiz editor and monitor actions. */
export function showQuizError(error: unknown, lang: Language) {
  Swal.fire(quizErrorAlertOptions(error, lang));
}
