import { motion, useReducedMotion } from "framer-motion";
import React from "react";
import { MdTimer } from "react-icons/md";
import { LuTrophy } from "react-icons/lu";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";
import type { LiveEnd, LiveItemEvent, LiveScores } from "../../interfaces/LiveQuiz";
import { ITEM_STYLE } from "./itemStyle";
import LiveAvatar from "./LiveAvatar";
import { barPercent, moreCount } from "./playBoard";
import { latestPranks } from "./prankQueue";

type Props = {
  lang: Language;
  end: LiveEnd | null | undefined;
  endPoints: number | null | undefined;
  /** TIME: the countdown's mm:ss; null in a POINTS game. */
  clockLabel: string | null;
  /** The last minute: the countdown turns yellow. */
  clockUrgent?: boolean;
  /** From the `scores` event; null until the first one arrives. */
  scores: LiveScores | null;
  /** Fallback for "+ N more" before the first score list. */
  playerCount: number;
  /** Item events from useLiveQuizHost, newest last. */
  items: LiveItemEvent[];
};

/**
 * The teacher's screen while a Play game runs: no question, only the target,
 * the live score list (best first) and the latest pranks. Students answer at
 * their own pace on their phones.
 */
export default function HostPlay({
  lang,
  end,
  endPoints,
  clockLabel,
  clockUrgent = false,
  scores,
  playerCount,
  items,
}: Props) {
  const reduceMotion = useReducedMotion();
  const rows = scores ? [...scores.top].sort((a, b) => a.place - b.place) : [];
  const more = moreCount(scores?.playerCount ?? playerCount, rows.length);
  const target = end === "POINTS" ? endPoints ?? null : null;
  const pranks = latestPranks(items);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        {end === "TIME" && clockLabel !== null ? (
          <p
            role="timer"
            className={`flex items-center gap-2 text-4xl font-bold tabular-nums sm:text-5xl ${
              clockUrgent ? "text-warning-color" : ""
            }`}
          >
            <MdTimer aria-hidden className="shrink-0" />
            {t.timeLeft(lang, clockLabel)}
          </p>
        ) : target !== null ? (
          <p className="flex items-center gap-2 text-3xl font-bold sm:text-4xl">
            <LuTrophy aria-hidden className="shrink-0 text-warning-color" />
            {t.firstTo(lang, target)}
          </p>
        ) : null}
        <p className="text-sm font-semibold text-white/80">{t.playOnPhones(lang)}</p>
      </div>

      <div className="flex flex-1 flex-col gap-4 lg:flex-row">
        <section className="min-w-0 flex-1" aria-label={t.playScoresTitle(lang)}>
          <h2 className="mb-2 inline-block rounded-full border border-white/30 bg-white/15 px-3 py-1 text-sm font-semibold">
            {t.playScoresTitle(lang)}
          </h2>
          {rows.length === 0 ? (
            <p className="py-10 text-center text-xl font-semibold">
              {t.playScoresWaiting(lang)}
            </p>
          ) : (
            <ol className="flex flex-col gap-1.5">
              {rows.map((r) => {
                const pct = barPercent(r.gameScore, target);
                const leader = r.place === 1;
                return (
                  <motion.li
                    key={r.playerId}
                    layout={!reduceMotion}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    className={`flex items-center gap-3 rounded-2xl bg-white px-3 py-1.5 text-base font-bold text-icon-color sm:text-lg ${
                      leader ? "ring-4 ring-warning-color" : ""
                    }`}
                  >
                    <span className="w-7 shrink-0 text-right tabular-nums text-icon-color/50">
                      {r.place}
                    </span>
                    <LiveAvatar photo={r.photo} name={r.name} id={`play-${r.playerId}`} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{r.name}</span>
                      {pct !== null && (
                        <span
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(pct)}
                          className="mt-1 block h-1.5 w-full overflow-hidden rounded-full bg-icon-color/10"
                        >
                          <span
                            className="block h-full rounded-full bg-warning-color transition-[width] duration-500 motion-reduce:transition-none"
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {r.gameScore.toLocaleString("en-US")}
                    </span>
                  </motion.li>
                );
              })}
            </ol>
          )}
          {more > 0 && (
            <p className="mt-2 text-center text-sm font-semibold text-white/80">
              {t.playMore(lang, more)}
            </p>
          )}
        </section>

        <aside className="shrink-0 rounded-2xl border border-white/20 bg-white/10 p-3 lg:w-72 lg:self-start">
          <h2 className="mb-2 text-sm font-semibold">{t.latestPranks(lang)}</h2>
          {pranks.length === 0 ? (
            <p className="text-sm text-white/70">{t.noPranksYet(lang)}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {pranks.map((e) => {
                const style = ITEM_STYLE[e.kind];
                return (
                  <li key={e.id} className="flex items-start gap-2 text-sm">
                    <span
                      aria-hidden
                      className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: style.bg, color: style.color }}
                    >
                      <style.Icon size={14} />
                    </span>
                    <span className="min-w-0 break-words">
                      <b>{e.by.name}</b> {t.prankDid(lang, e.kind, e.amount)}{" "}
                      <b>{e.to.name}</b>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
