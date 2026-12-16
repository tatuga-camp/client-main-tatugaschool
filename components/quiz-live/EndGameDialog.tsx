import Swal from "sweetalert2";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";
import type { LiveFinal, LiveState } from "../../interfaces/LiveQuiz";
import { endPrompt, playedQuestions } from "./endGame";

/**
 * Asks how to end the game. Resolves to null when the teacher backs out,
 * otherwise to the `save` flag to send with `act('end', save)`.
 * At the final screen it asks only when a class game's scores are not saved.
 */
export async function askEndGame(
  lang: Language,
  state: LiveState,
  final: LiveFinal | null = null,
): Promise<{ save: boolean } | null> {
  const played = playedQuestions(state);
  const kind = endPrompt(state, played, final);
  if (kind === "none") return { save: false };

  if (kind === "ask-save") {
    const answer = await Swal.fire({
      title: t.endConfirmTitle(lang),
      // At final the played count would be the total even with skips.
      text:
        state.phase === "final"
          ? t.endSaveQuestionFinal(lang)
          : t.endSaveQuestion(lang, played, state.questionCount),
      showDenyButton: true,
      showCancelButton: true,
      focusDeny: true,
      confirmButtonText: t.save(lang),
      denyButtonText: t.dontSave(lang),
      cancelButtonText: t.cancel(lang),
      // SweetAlert needs hex: primary-color and a neutral gray from tailwind.config.ts.
      confirmButtonColor: "#2C7CD1",
      denyButtonColor: "#6B7280",
    });
    if (answer.isConfirmed) return { save: true };
    if (answer.isDenied) return { save: false };
    return null;
  }

  const answer = await Swal.fire({
    title: t.endConfirmTitle(lang),
    showCancelButton: true,
    confirmButtonText: t.endGame(lang),
    cancelButtonText: t.cancel(lang),
    confirmButtonColor: "#F04438",
  });
  return answer.isConfirmed ? { save: false } : null;
}
