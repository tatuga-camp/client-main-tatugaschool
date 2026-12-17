import { motion, useReducedMotion } from "framer-motion";
import React, { useEffect, useMemo, useState } from "react";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";
import type { LiveStanding } from "../../interfaces/LiveQuiz";
import { mascotForPhoto } from "../../utils/mascot";
import { placeMoves } from "./liveClock";
import LiveAvatar from "./LiveAvatar";
import NextButton from "./NextButton";

type Props = {
  lang: Language;
  questionNumber: number;
  top: LiveStanding[];
  onNext: () => void;
  busy: boolean;
  /** Called once when the rows slide, with how many rows moved. */
  onSlide?: (moved: number) => void;
};

/** placeChange > 0 means the player moved up, so the old place was below. */
function previousPlaces(top: LiveStanding[]): LiveStanding[] {
  return top.map((s) => ({ ...s, place: s.place + s.placeChange }));
}

/** Top 5: rows start at their old places, then slide to the new ones. */
export default function HostBoard({ lang, questionNumber, top, onNext, busy, onSlide }: Props) {
  const reduceMotion = useReducedMotion();
  const before = useMemo(() => previousPlaces(top), [top]);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    setSettled(false);
    const id = window.setTimeout(() => {
      setSettled(true);
      onSlide?.(placeMoves(before, top).length);
    }, 1100);
    return () => window.clearTimeout(id);
    // onSlide is a callback from the page; only new standings restart the slide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [before, top]);

  // Reduce motion: no slide, the settled order straight away.
  const rows = settled || reduceMotion
    ? [...top].sort((a, b) => a.place - b.place)
    : [...before].sort((a, b) => a.place - b.place);
  const shown = new Map(top.map((s) => [s.playerId, s]));
  const leaderId = top.find((s) => s.place === 1)?.playerId;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full border border-white/30 bg-white/15 px-3 py-1 text-sm font-semibold">
          {t.leaderboardTitle(lang)}
        </span>
        <span className="rounded-full border border-white/30 bg-white/15 px-3 py-1 text-sm font-semibold">
          {t.afterQuestion(lang, questionNumber)}
        </span>
      </div>

      {top.length === 0 ? (
        <p className="py-10 text-center text-xl font-semibold">{t.noScoresYet(lang)}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {rows.map((row, i) => {
            const now = shown.get(row.playerId) ?? row;
            const hop =
              settled &&
              !reduceMotion &&
              now.playerId === leaderId &&
              mascotForPhoto(now.photo) !== null;
            return (
              <motion.li
                key={row.playerId}
                layout={!reduceMotion}
                transition={{ type: "spring", stiffness: 260, damping: 18 }}
                className="flex items-center gap-3 rounded-2xl bg-white px-4 py-2.5 text-lg font-bold text-icon-color sm:text-xl"
              >
                <span className="w-7 shrink-0 text-icon-color/50">{settled || reduceMotion ? now.place : i + 1}</span>
                <motion.span
                  animate={hop ? { y: [0, -16, -6, 0] } : { y: 0 }}
                  transition={hop ? { duration: 0.7, repeat: Infinity, ease: "easeInOut" } : undefined}
                >
                  <LiveAvatar
                    // Remount the leader once settled so its happy clip plays.
                    key={settled && now.playerId === leaderId ? "lead" : "row"}
                    photo={now.photo}
                    name={now.name}
                    id={now.playerId}
                    size={44}
                    mood={settled && now.playerId === leaderId ? "happy" : undefined}
                  />
                </motion.span>
                <span className="min-w-0 flex-1 truncate">{now.name}</span>
                <span className="flex shrink-0 items-center gap-2 tabular-nums">
                  {now.gameScore.toLocaleString()}
                  {settled && now.placeChange !== 0 && (
                    <small
                      className={`text-sm ${now.placeChange > 0 ? "text-success-color" : "text-error-color"}`}
                    >
                      {now.placeChange > 0 ? "▲" : "▼"}
                      {Math.abs(now.placeChange)}
                    </small>
                  )}
                </span>
              </motion.li>
            );
          })}
        </ol>
      )}

      <NextButton lang={lang} onClick={onNext} disabled={busy} />
    </div>
  );
}
