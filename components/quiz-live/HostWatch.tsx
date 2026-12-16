import { motion, useReducedMotion } from "framer-motion";
import React, { useEffect, useRef } from "react";
import { MdAudiotrack, MdReplay } from "react-icons/md";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";
import type { LiveQuestion } from "../../interfaces/LiveQuiz";
import { HostPrompt } from "./HostQuestion";

type Props = {
  lang: Language;
  question: LiveQuestion;
  /** The game is paused: the clip pauses with it. */
  paused: boolean;
  /** The clip ended or the teacher tapped Start answering. */
  onDone: () => void;
};

/** A video or sound clip plays first; answering starts when it ends. */
export default function HostWatch({ lang, question, paused, onDone }: Props) {
  const reduceMotion = useReducedMotion();
  const mediaRef = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const attachment = question.attachment;
  const isVideo = attachment?.kind === "VIDEO";

  useEffect(() => {
    // The teacher's last click (Next) lets the clip start with sound; if the
    // browser refuses, the controls are there.
    mediaRef.current?.play().catch(() => {});
  }, []);

  // Pause holds the clip too. On resume it plays on; if it ended during the
  // pause (when Next could not be sent), answering starts now.
  const wasPlaying = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const media = mediaRef.current;
    if (!media) return;
    if (paused) {
      wasPlaying.current = !media.paused && !media.ended;
      media.pause();
      return;
    }
    if (media.ended) onDoneRef.current();
    else if (wasPlaying.current) media.play().catch(() => {});
    wasPlaying.current = false;
  }, [paused]);

  const playAgain = () => {
    const media = mediaRef.current;
    if (!media) return;
    media.currentTime = 0;
    media.play().catch(() => {});
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4">
      <span className="self-start rounded-full border border-white/30 bg-white/15 px-3 py-1 text-sm font-semibold">
        {isVideo ? t.watchFirst(lang) : t.listenFirst(lang)}
      </span>
      {attachment &&
        (isVideo ? (
          <video
            ref={mediaRef}
            src={attachment.url}
            controls
            playsInline
            controlsList="nodownload"
            onEnded={onDone}
            className="max-h-[55vh] w-full rounded-2xl border-[3px] border-white bg-icon-color object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-white/40 bg-white/10 p-6">
            <MdAudiotrack className="text-6xl" aria-hidden />
            <span className="max-w-full truncate text-sm opacity-90">{attachment.name}</span>
            <audio
              ref={mediaRef}
              src={attachment.url}
              controls
              controlsList="nodownload"
              onEnded={onDone}
              className="w-full max-w-xl"
            />
          </div>
        ))}
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { y: -30, opacity: 0 }}
          animate={reduceMotion ? { opacity: 1 } : { y: 0, opacity: 1 }}
          className="max-h-40 min-w-0 flex-1 overflow-y-auto whitespace-pre-wrap break-words rounded-2xl bg-white px-4 py-3 text-center text-xl font-bold text-icon-color"
        >
          <HostPrompt question={question} />
        </motion.div>
        <button
          type="button"
          onClick={playAgain}
          className="flex items-center justify-center gap-2 rounded-2xl border border-white/30 bg-white/15 px-5 py-3 font-bold hover:bg-white/25"
        >
          <MdReplay size={20} aria-hidden />
          {t.playAgain(lang)}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="rounded-2xl border-b-4 border-icon-color/25 bg-warning-color px-6 py-3 text-lg font-bold text-icon-color active:translate-y-0.5 active:border-b-2"
        >
          {t.startAnswering(lang)}
        </button>
      </div>
    </div>
  );
}
