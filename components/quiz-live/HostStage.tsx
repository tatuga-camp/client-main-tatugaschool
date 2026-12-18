import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  MdFullscreen,
  MdFullscreenExit,
  MdClose,
  MdPause,
  MdPlayArrow,
  MdSkipNext,
  MdStop,
  MdVolumeOff,
  MdVolumeUp,
} from "react-icons/md";
import { FiUsers } from "react-icons/fi";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";
import type { LivePlayer, LiveState } from "../../interfaces/LiveQuiz";
import useClickOutside from "../../hook/useClickOutside";
import { canPause, canSkip } from "./hostAction";
import { targetLabel, type TargetLabel } from "./liveClock";
import { repeats } from "./liveSetup";

type Props = {
  lang: Language;
  state: LiveState;
  status: "connecting" | "live" | "reconnecting" | "gone";
  /** Changes once per scene; drives the sweep and the scene swap. */
  sceneKey: string;
  soundOn: boolean;
  onToggleSound: () => void;
  onPause: () => void;
  onResume: () => void;
  /** Skip the current question (intro, watch, open, closed). */
  onSkip: () => void;
  onEnd: () => void;
  /** serverNow - clientNow, for the countdown of a TIME game. */
  clockOffset?: number;
  players: LivePlayer[];
  onKick: (playerId: string) => void;
  /** Drawn over the scene (the prank banner). */
  overlay?: React.ReactNode;
  children: React.ReactNode;
};

const IN_GAME = new Set(["intro", "watch", "open", "closed", "reveal", "board"]);

function clockText(msLeft: number): string {
  const total = Math.ceil(msLeft / 1000);
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

function targetText(lang: Language, target: TargetLabel): string {
  if (target.kind === "points") return t.firstTo(lang, target.points);
  if (target.kind === "time") return t.timeLeft(lang, clockText(target.msLeft));
  return t.lastRound(lang);
}

function TopButton({
  label,
  onClick,
  children,
  disabled,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        // Drop focus so the space bar goes back to moving the game on.
        e.currentTarget.blur();
        onClick();
      }}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="flex h-10 items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3 text-sm font-semibold text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warning-color disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** Full-viewport projector frame: top bar, yellow scene sweep, fullscreen. */
export default function HostStage({
  lang,
  state,
  status,
  sceneKey,
  soundOn,
  onToggleSound,
  onPause,
  onResume,
  onSkip,
  onEnd,
  clockOffset = 0,
  players,
  onKick,
  overlay,
  children,
}: Props) {
  const reduceMotion = useReducedMotion();
  const listRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [sweep, setSweep] = useState(0);
  const firstScene = useRef(true);
  const closeList = useCallback(() => setListOpen(false), []);
  useClickOutside(listRef, closeList);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    if (firstScene.current) {
      firstScene.current = false;
      return;
    }
    setSweep((n) => n + 1);
  }, [sceneKey]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      // The whole page, not the stage: element fullscreen draws only that
      // element's subtree, which would hide the dialogs and the PDF viewer
      // mounted on document.body. The stage is fixed inset-0, so it looks
      // the same.
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  const [nowMs, setNowMs] = useState(() => Date.now());
  const timed = state.settings.end === "TIME";
  useEffect(() => {
    if (!timed) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timed]);
  const target = targetLabel(state, nowMs, clockOffset);
  const repeating = repeats(state.settings);

  const playing = IN_GAME.has(state.phase);
  const ended = state.phase === "ended";

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-primary-color bg-gradient-to-br from-icon-color/40 via-transparent to-white/15 font-Anuphan text-white"
    >
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {playing && state.questionIndex >= 0 ? (
            <span className="rounded-full border border-white/30 bg-white/15 px-3 py-1.5 text-sm font-semibold">
              {repeating
                ? t.questionN(lang, state.questionIndex + 1)
                : t.questionOf(lang, state.questionIndex + 1, state.questionCount)}
            </span>
          ) : (
            <b className="min-w-0 truncate text-lg">{state.title}</b>
          )}
          {playing && target && (
            <span className="rounded-full border border-white/30 bg-warning-color px-3 py-1.5 text-sm font-semibold tabular-nums text-icon-color">
              {targetText(lang, target)}
            </span>
          )}
          <div ref={listRef} className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setListOpen((v) => !v);
              }}
              aria-expanded={listOpen}
              className="flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3 py-1.5 text-sm font-semibold hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warning-color"
            >
              <FiUsers aria-hidden />
              {t.playersCount(lang, state.playerCount)}
            </button>
            {listOpen && (
              <ul className="absolute left-0 top-full z-[70] mt-2 max-h-72 w-64 overflow-y-auto rounded-2xl bg-white p-2 text-icon-color shadow-lg">
                {players.length === 0 && (
                  <li className="px-2 py-1 text-sm text-icon-color/60">
                    {t.needOnePlayer(lang)}
                  </li>
                )}
                {players.map((p) => (
                  <li
                    key={p.id}
                    className={`flex items-center gap-2 rounded-xl px-2 py-1 ${p.connected ? "" : "opacity-50"}`}
                  >
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                      {p.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onKick(p.id)}
                      aria-label={`${t.kick(lang)}: ${p.name}`}
                      title={t.kick(lang)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-error-color hover:bg-error-color/10"
                    >
                      <MdClose size={16} aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TopButton
            label={soundOn ? t.soundOn(lang) : t.soundOff(lang)}
            onClick={onToggleSound}
          >
            {soundOn ? <MdVolumeUp size={20} /> : <MdVolumeOff size={20} />}
          </TopButton>
          {canSkip(state.phase) && (
            <TopButton label={t.skip(lang)} onClick={onSkip}>
              <MdSkipNext size={20} />
              <span className="hidden sm:inline">{t.skip(lang)}</span>
            </TopButton>
          )}
          {playing && state.paused ? (
            <TopButton label={t.resume(lang)} onClick={onResume}>
              <MdPlayArrow size={20} />
              <span className="hidden sm:inline">{t.resume(lang)}</span>
            </TopButton>
          ) : (
            // The server refuses pause while a question is open (spec 6.2:
            // pause between questions), so the button is not offered then.
            canPause(state.phase) && (
              <TopButton label={t.pause(lang)} onClick={onPause}>
                <MdPause size={20} />
                <span className="hidden sm:inline">{t.pause(lang)}</span>
              </TopButton>
            )
          )}
          {!ended && (
            <TopButton label={t.endGame(lang)} onClick={onEnd}>
              <MdStop size={20} />
              <span className="hidden sm:inline">{t.endGame(lang)}</span>
            </TopButton>
          )}
          <TopButton
            label={isFullscreen ? t.exitFullscreen(lang) : t.fullscreen(lang)}
            onClick={toggleFullscreen}
          >
            {isFullscreen ? (
              <MdFullscreenExit size={22} />
            ) : (
              <MdFullscreen size={22} />
            )}
          </TopButton>
        </div>
      </header>

      {status === "reconnecting" && (
        <div
          role="status"
          className="relative z-20 mx-auto mb-2 rounded-full bg-warning-color px-4 py-1 text-sm font-semibold text-icon-color"
        >
          {t.reconnecting(lang)}
        </div>
      )}

      <main className="relative z-10 min-h-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={sceneKey}
            className="absolute inset-0 flex flex-col overflow-y-auto px-4 pb-4 sm:px-8 sm:pb-6"
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              transition: { duration: 0.2, delay: reduceMotion ? 0 : 0.15 },
            }}
            exit={{ opacity: 0, transition: { duration: reduceMotion ? 0.2 : 0.15 } }}
          >
            {children}
          </motion.div>
        </AnimatePresence>

        {overlay}

        {state.paused && playing && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-icon-color/60 backdrop-blur-sm">
            <div className="flex flex-col items-center gap-4">
              <span className="text-5xl font-bold">{t.paused(lang)}</span>
              <button
                type="button"
                onClick={onResume}
                className="rounded-2xl border-b-4 border-icon-color/25 bg-warning-color px-8 py-3 text-xl font-bold text-icon-color active:translate-y-0.5 active:border-b-2"
              >
                {t.resume(lang)}
              </button>
            </div>
          </div>
        )}
      </main>

      {!reduceMotion && sweep > 0 && (
        <motion.div
          key={sweep}
          aria-hidden
          className="pointer-events-none absolute inset-y-[-10%] left-[-20%] right-[-20%] z-50 bg-warning-color"
          initial={{ x: "-110%", skewX: -12 }}
          animate={{ x: ["-110%", "0%", "0%", "110%"] }}
          transition={{ duration: 0.7, times: [0, 0.45, 0.55, 1], ease: "easeInOut" }}
        />
      )}
    </div>
  );
}
