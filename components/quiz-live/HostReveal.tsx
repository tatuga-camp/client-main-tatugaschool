import { motion, useReducedMotion } from "framer-motion";
import React from "react";
import { MdCheck } from "react-icons/md";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";
import type { LiveQuestion, LiveReveal } from "../../interfaces/LiveQuiz";
import { choiceLayout, choiceStyle } from "./choiceStyle";
import { ChoiceLabel, HostPrompt } from "./HostQuestion";
import NextButton from "./NextButton";

type Props = {
  lang: Language;
  question: LiveQuestion;
  reveal: LiveReveal | null;
  onNext: () => void;
  busy: boolean;
};

/** Wrong choices dim, the right one glows; counts show how the class answered. */
export default function HostReveal({ lang, question, reveal, onNext, busy }: Props) {
  const reduceMotion = useReducedMotion();
  const correct = new Set(reveal?.correctChoices ?? []);
  const counts = reveal?.choiceCounts ?? [];
  const most = Math.max(1, ...counts);
  const layout = choiceLayout(question.choices.length);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full border border-white/30 bg-white/15 px-3 py-1 text-sm font-semibold">
          {t.answerTitle(lang)}
        </span>
      </div>
      <div className="max-h-[22vh] overflow-y-auto whitespace-pre-wrap break-words rounded-2xl bg-white px-5 py-3 text-center text-xl font-bold text-icon-color sm:text-2xl">
        <HostPrompt question={question} />
      </div>

      {question.type === "FILL_BLANK" ? (
        <div className="flex flex-col gap-3">
          <span className="text-lg font-semibold">{t.acceptedAnswers(lang)}</span>
          {(reveal?.acceptedAnswers ?? []).map((answers, i) => (
            <div
              key={i}
              className="flex flex-wrap items-center gap-2 rounded-2xl bg-success-color px-4 py-3 text-lg font-bold outline outline-4 outline-white"
            >
              {(reveal?.acceptedAnswers.length ?? 0) > 1 && (
                <span className="rounded-lg bg-white/25 px-2 py-0.5 text-sm">
                  {t.blankLabel(lang, i + 1)}
                </span>
              )}
              <span className="min-w-0 break-words">{answers.join(" / ")}</span>
            </div>
          ))}
        </div>
      ) : (
        <ul className={layout.list}>
          {question.choices.map((choice, i) => {
            const style = choiceStyle(i);
            const right = correct.has(i);
            const count = counts[i] ?? 0;
            return (
              <motion.li
                key={i}
                initial={false}
                animate={
                  // Until the answer arrives, nothing is dimmed.
                  !reveal
                    ? { opacity: 1, scale: 1 }
                    : right
                    ? reduceMotion
                      ? { opacity: 1 }
                      : { opacity: 1, scale: [1, 1.06, 1] }
                    : { opacity: 0.3, scale: reduceMotion ? 1 : 0.96 }
                }
                transition={
                  right && !reduceMotion
                    ? { scale: { duration: 0.6, repeat: Infinity }, opacity: { duration: 0.4 } }
                    : { duration: 0.4 }
                }
                className={`relative flex items-center gap-3 overflow-hidden rounded-2xl border-b-[5px] border-black/20 font-bold text-white ${layout.item} ${style.className} ${right ? "outline outline-4 outline-white" : ""}`}
              >
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 bg-white/15"
                  style={{ width: `${(count / most) * 100}%` }}
                />
                <span className={`relative flex shrink-0 items-center justify-center rounded-lg bg-white/25 px-1.5 ${layout.badge}`}>
                  {style.letter}
                </span>
                <span className="relative flex min-w-0 flex-1">
                  <ChoiceLabel choice={choice} />
                </span>
                <span className="relative flex shrink-0 items-center gap-1 tabular-nums">
                  {count}
                  {right && <MdCheck size={24} aria-hidden />}
                </span>
              </motion.li>
            );
          })}
        </ul>
      )}

      <NextButton lang={lang} onClick={onNext} disabled={busy} />
    </div>
  );
}
