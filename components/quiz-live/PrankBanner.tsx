import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import React, { useEffect, useRef, useState } from "react";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";
import type { LiveItemEvent, LivePhase } from "../../interfaces/LiveQuiz";
import { ITEM_STYLE } from "./itemStyle";
import LiveAvatar from "./LiveAvatar";
import { afterId, bannerMs, dropsOn, nextBanner } from "./prankQueue";

type Props = {
  lang: Language;
  /** Item events from useLiveQuizHost: newest last, at most 20. */
  items: LiveItemEvent[];
  phase: LivePhase;
  /** Called once as each banner appears (play the sound here). */
  onShow?: (event: LiveItemEvent) => void;
};

/** The banner's grey line: the victim's score before → after, or what a
 *  meme does, or that a steal found nothing (never "0 → 0 points"). */
export function prankDetail(lang: Language, event: LiveItemEvent): string {
  if (event.kind === "meme") return t.prankMemeNext(lang);
  if (event.kind === "steal" && event.amount <= 0) {
    return t.prankNothingToSteal(lang);
  }
  return t.prankScore(lang, event.to.before, event.to.after);
}

/**
 * One banner per item use, over the reveal, the board and the intro. Banners
 * queue; the ones still waiting are dropped when a question opens.
 */
export default function PrankBanner({ lang, items, phase, onShow }: Props) {
  const reduceMotion = useReducedMotion();
  const [current, setCurrent] = useState<LiveItemEvent | null>(null);
  // The last banner shown or dropped: only newer events are still to show.
  const [doneId, setDoneId] = useState<string | null>(null);
  const onShowRef = useRef(onShow);
  onShowRef.current = onShow;
  const dropping = dropsOn(phase);
  const lastItemId = items.length ? items[items.length - 1].id : null;

  useEffect(() => {
    if (!dropping) return;
    setCurrent(null);
    if (lastItemId !== null) setDoneId(lastItemId);
  }, [dropping, lastItemId]);

  const waiting = afterId(items, doneId).length;
  useEffect(() => {
    if (dropping || current) return;
    const next = nextBanner(items, doneId);
    if (!next) return;
    setCurrent(next);
    setDoneId(next.id);
    onShowRef.current?.(next);
  }, [dropping, current, items, doneId]);

  const currentId = current?.id ?? null;
  const waitingMs = bannerMs(waiting);
  useEffect(() => {
    if (currentId === null) return;
    const id = window.setTimeout(() => setCurrent(null), waitingMs);
    return () => window.clearTimeout(id);
    // The length of the wait is read when the banner appears, not re-read as
    // more events arrive, so a new event does not restart the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  const style = current ? ITEM_STYLE[current.kind] : null;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-4 z-30 flex justify-center px-4">
      <AnimatePresence>
        {current && style && (
          <motion.div
            key={current.id}
            role="status"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -40, scale: 0.92 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -24 }}
            transition={{ duration: reduceMotion ? 0.15 : 0.3 }}
            className="flex w-full max-w-3xl flex-col items-center gap-3 rounded-3xl border-4 bg-white p-4 text-icon-color shadow-xl sm:flex-row sm:gap-5 sm:p-5"
            style={{ borderColor: style.color }}
          >
            <div className="flex items-center gap-3">
              <LiveAvatar
                photo={current.by.photo}
                name={current.by.name}
                id={`by-${current.id}`}
                size={64}
              />
              <span
                aria-hidden
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: style.bg, color: style.color }}
              >
                <style.Icon size={28} />
              </span>
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className="text-lg font-bold leading-snug sm:text-xl">
                <span className="break-words">{current.by.name}</span>{" "}
                <span style={{ color: style.color }}>
                  {t.prankDid(lang, current.kind, current.amount)}
                </span>{" "}
                <span className="break-words">{current.to.name}</span>
              </p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums text-icon-color/70">
                {prankDetail(lang, current)}
              </p>
            </div>
            <LiveAvatar
              photo={current.to.photo}
              name={current.to.name}
              id={`to-${current.id}`}
              mood="sad"
              size={64}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
