import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import React from "react";
import { MdClose } from "react-icons/md";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";
import type { LivePlayer } from "../../interfaces/LiveQuiz";
import QRCode from "../subject/QRCode";
import { formatJoinCode } from "./choiceStyle";
import LiveAvatar from "./LiveAvatar";

/**
 * Where a student who cannot scan types the code: the student app's
 * code page /live (the same box as on /welcome, shorter to type off a
 * projector), shown without the protocol.
 * Null when the student app's address is not configured.
 */
export function codeEntryPlace(studentUrl: string | undefined): string | null {
  const host = (studentUrl ?? "").trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return host ? `${host}/live` : null;
}

type Props = {
  lang: Language;
  title: string;
  code: string;
  token: string;
  players: LivePlayer[];
  onStart: () => void;
  starting: boolean;
  onKick: (playerId: string) => void;
};

export default function HostLobby({
  lang,
  title,
  code,
  token,
  players,
  onStart,
  starting,
  onKick,
}: Props) {
  const reduceMotion = useReducedMotion();
  const joinUrl = `${process.env.NEXT_PUBLIC_STUDENT_CLIENT_URL}/live/${token}`;
  const canStart = players.length > 0 && !starting;
  const codePlace = codeEntryPlace(process.env.NEXT_PUBLIC_STUDENT_CLIENT_URL);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 py-2">
      <h1 className="text-center text-2xl font-bold sm:text-3xl">{title}</h1>
      <div className="flex flex-col items-center justify-center gap-6 md:flex-row md:gap-10">
        <div className="w-56 overflow-hidden rounded-2xl border-[6px] border-white bg-white text-icon-color sm:w-64">
          <QRCode url={joinUrl} setTriggerQRCode={() => {}} variant="embed" />
        </div>
        <div className="flex flex-col items-center gap-2 text-center md:items-start md:text-left">
          <span className="text-base opacity-90">{t.scanToJoin(lang)}</span>
          {codePlace && (
            <span className="break-all text-sm opacity-80">{t.orTypeCodeAt(lang, codePlace)}</span>
          )}
          <span className="text-sm opacity-80">{t.joinCode(lang)}</span>
          <span className="text-6xl font-bold leading-none tracking-[0.12em] sm:text-7xl">
            {formatJoinCode(code)}
          </span>
          <button
            type="button"
            onClick={onStart}
            disabled={!canStart}
            className="mt-4 rounded-2xl border-b-4 border-icon-color/25 bg-warning-color px-10 py-3 text-2xl font-bold text-icon-color transition-transform active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t.start(lang)}
          </button>
          <span className="text-sm opacity-80">
            {players.length === 0
              ? t.needOnePlayer(lang)
              : t.playersCount(lang, players.length)}
          </span>
        </div>
      </div>

      <div className="flex flex-col items-center gap-2">
        <span className="text-lg font-semibold">{t.lobbyTitle(lang)}</span>
        <ul className="flex flex-wrap justify-center gap-4">
          <AnimatePresence initial={false}>
            {players.map((p) => (
              <motion.li
                key={p.id}
                className={`group relative flex w-20 flex-col items-center gap-1 ${p.connected ? "" : "opacity-50"}`}
                initial={reduceMotion ? { opacity: 0 } : { scale: 0 }}
                animate={reduceMotion ? { opacity: 1 } : { scale: [0, 1.18, 1] }}
                exit={reduceMotion ? { opacity: 0 } : { scale: 0, opacity: 0 }}
                transition={
                  reduceMotion ? { duration: 0.2 } : { duration: 0.45, ease: [0.3, 1.5, 0.5, 1] }
                }
              >
                <button
                  type="button"
                  onClick={() => onKick(p.id)}
                  aria-label={`${t.kick(lang)}: ${p.name}`}
                  title={t.kick(lang)}
                  className="absolute -right-1 -top-1 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-error-color text-white shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warning-color transition-opacity focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
                >
                  <MdClose size={14} aria-hidden />
                </button>
                <LiveAvatar photo={p.photo} name={p.name} id={p.id} mood="happy" size={64} />
                <span className="w-full truncate text-center text-sm font-semibold">
                  {p.name}
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>
    </div>
  );
}
