import { motion, useReducedMotion } from "framer-motion";
import React, { useEffect } from "react";
import { FiArrowRight } from "react-icons/fi";
import { IoMdClose } from "react-icons/io";
import { demoLanguageData as t } from "../../data/languages/demo";
import type { Language } from "../../interfaces";
import { mascotForPhoto } from "../../utils/mascot";
import MascotAvatar from "../student/MascotAvatar";

const MASCOT_PHOTO = "https://storage.tatugaschool.com/AVATAR/16.png";

type Props = {
  language: Language;
  /** The topic's own heading and line (DemoTopic.finishTitle / finishBody). */
  title: string;
  body: string;
  /** Title of the next topic in how-to order; null on the last topic. */
  nextTopicTitle: string | null;
  onNextTopic: () => void;
  onSignUp: () => void;
  onBackToHowTo: () => void;
  onDismiss: () => void;
};

/** Shown once every step is done. Dismissible, so the visitor can keep exploring. */
function FinishCard({
  language: lang,
  title,
  body,
  nextTopicTitle,
  onNextTopic,
  onSignUp,
  onBackToHowTo,
  onDismiss,
}: Props) {
  const reduceMotion = useReducedMotion();
  const mascot = mascotForPhoto(MASCOT_PHOTO);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDismiss]);

  return (
    <div
      data-demo-guide="finish"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 font-Anuphan"
    >
      <motion.button
        type="button"
        aria-label={t.close(lang)}
        onClick={onDismiss}
        className="absolute inset-0 h-full w-full bg-black/50"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.2 }}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-finish-title"
        className="relative flex w-[min(26rem,100%)] flex-col items-center gap-4 rounded-3xl bg-white px-6 pb-6 pt-4 text-center shadow-xl"
        initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={reduceMotion ? { duration: 0 } : { type: "spring", damping: 22, stiffness: 260 }}
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t.close(lang)}
          className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full text-xl text-icon-color/70 transition-colors hover:bg-background-color"
        >
          <IoMdClose aria-hidden />
        </button>
        <div className="relative mt-2 h-36 w-36 overflow-hidden rounded-full bg-primary-color/10 ring-4 ring-warning-color/80">
          {mascot ? (
            <MascotAvatar
              id="demo-finish"
              clips={mascot}
              alt=""
              tapToPlay
              greetOnMount={!reduceMotion}
              sizes="144px"
            />
          ) : null}
        </div>
        <h2 id="demo-finish-title" className="text-2xl font-bold text-icon-color">
          {title}
        </h2>
        <p className="text-sm leading-relaxed text-icon-color/70">
          {body}
        </p>
        <div className="flex w-full flex-col gap-2">
          <button
            type="button"
            onClick={onSignUp}
            className="flex h-11 items-center justify-center rounded-xl bg-primary-color px-4 font-semibold text-white transition-colors hover:bg-primary-color-hover active:bg-primary-color-focus"
          >
            {t.signUp(lang)}
          </button>
          {nextTopicTitle !== null && (
            <button
              type="button"
              onClick={onNextTopic}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-primary-color px-4 py-2 font-semibold text-primary-color transition-colors hover:bg-primary-color/10"
            >
              <span className="min-w-0">{t.nextTopic(lang, nextTopicTitle)}</span>
              <FiArrowRight aria-hidden className="shrink-0" />
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onBackToHowTo}
              className="flex h-10 items-center justify-center rounded-xl border border-icon-color/15 px-3 text-sm font-semibold text-icon-color transition-colors hover:bg-background-color"
            >
              {t.backToHowTo(lang)}
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="flex h-10 items-center justify-center rounded-xl border border-icon-color/15 px-3 text-sm font-semibold text-icon-color transition-colors hover:bg-background-color"
            >
              {t.keepExploring(lang)}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default FinishCard;
