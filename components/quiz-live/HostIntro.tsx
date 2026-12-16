import { AnimatePresence, motion } from "framer-motion";
import React, { useEffect, useState } from "react";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";

type Props = {
  lang: Language;
  questionNumber: number;
  questionCount: number;
};

/** "Question 4 of 12" and a 3 · 2 · 1 that zooms in and shrinks away. */
export default function HostIntro({ lang, questionNumber, questionCount }: Props) {
  const [count, setCount] = useState(3);

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setCount(2), 900),
      window.setTimeout(() => setCount(1), 1800),
      window.setTimeout(() => setCount(0), 2700),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, []);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <span className="rounded-full border border-white/30 bg-white/15 px-6 py-2 text-2xl font-semibold">
        {t.questionOf(lang, questionNumber, questionCount)}
      </span>
      <div className="flex h-52 items-center justify-center">
        <AnimatePresence mode="popLayout">
          {count > 0 && (
            <motion.span
              key={count}
              className="block text-[10rem] font-bold leading-none"
              initial={{ scale: 2.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            >
              {count}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
