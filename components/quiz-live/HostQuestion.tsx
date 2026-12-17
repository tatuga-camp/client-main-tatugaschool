import { motion, useReducedMotion } from "framer-motion";
import dynamic from "next/dynamic";
import React, { useState } from "react";
import { MdClose, MdPictureAsPdf, MdReplay } from "react-icons/md";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";
import type { LiveChoice, LiveQuestion } from "../../interfaces/LiveQuiz";
import { promptSegments } from "../../utils/quizDraft";
import { choiceLayout, choiceStyle } from "./choiceStyle";

const PdfViewerSheet = dynamic(() => import("../quiz/PdfViewerSheet"), {
  ssr: false,
});

type Props = {
  lang: Language;
  question: LiveQuestion;
  answeredCount: number;
  playerCount: number;
  remainingMs: number;
  totalMs: number;
  /** Time's up: choices shake once and freeze. */
  closed: boolean;
  /** A replayed clip opened (true) or closed (false): game music pauses meanwhile. */
  onClip?: (open: boolean) => void;
};

export function ChoiceLabel({ choice }: { choice: LiveChoice }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      {choice.imageUrl && (
        <img
          src={choice.imageUrl}
          alt=""
          className="h-14 w-14 shrink-0 rounded-lg bg-white object-contain"
        />
      )}
      <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{choice.text}</span>
    </span>
  );
}

/**
 * The question text. A fill-in prompt carries its blanks as {{id}} tokens;
 * each one is drawn as a numbered gap, numbered by first appearance, so gap n
 * is the phone's "Blank n" box and the reveal's "Blank n" row.
 */
export function HostPrompt({ question }: { question: LiveQuestion }) {
  if (question.type !== "FILL_BLANK") return <>{question.prompt}</>;
  const numbers = new Map<string, number>();
  return (
    <>
      {promptSegments(question.prompt).map((segment, i) => {
        if (segment.kind === "text") return <span key={i}>{segment.text}</span>;
        let n = numbers.get(segment.blankId);
        if (n === undefined) {
          n = numbers.size + 1;
          numbers.set(segment.blankId, n);
        }
        return (
          <span
            key={i}
            className="mx-1 inline-flex items-baseline gap-1 rounded-lg bg-primary-color/10 px-2 text-primary-color"
          >
            <span className="text-[0.6em]">({n})</span>
            <span aria-hidden>____</span>
          </span>
        );
      })}
    </>
  );
}

/**
 * The picture beside the question, a PDF button, or Play again for a video or
 * sound clip (design 6.2: the teacher can replay a clip). Click the picture to
 * fill the stage; a replayed clip plays over the stage with a close button.
 */
export function QuestionMedia({
  lang,
  question,
  onClip,
}: {
  lang: Language;
  question: LiveQuestion;
  onClip?: (open: boolean) => void;
}) {
  const [zoom, setZoom] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [replay, setReplayState] = useState(false);
  const setReplay = (open: boolean) => {
    setReplayState(open);
    onClip?.(open);
  };
  const a = question.attachment;
  if (!a) return null;
  if (a.kind === "VIDEO" || a.kind === "AUDIO") {
    return (
      <>
        <button
          type="button"
          onClick={() => setReplay(true)}
          className="flex items-center justify-center gap-2 rounded-2xl border border-white/30 bg-white/15 px-4 py-3 font-bold hover:bg-white/25"
        >
          <MdReplay size={22} aria-hidden />
          <span className="min-w-0 truncate">{t.playAgain(lang)}</span>
        </button>
        {replay && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-icon-color/90 p-6">
            <button
              type="button"
              aria-label={t.closeClip(lang)}
              onClick={() => setReplay(false)}
              className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-2xl text-white"
            >
              <MdClose />
            </button>
            {a.kind === "VIDEO" ? (
              <video
                src={a.url}
                controls
                autoPlay
                playsInline
                controlsList="nodownload"
                className="max-h-full max-w-full rounded-2xl border-[3px] border-white bg-icon-color object-contain"
              />
            ) : (
              <audio
                src={a.url}
                controls
                autoPlay
                controlsList="nodownload"
                className="w-full max-w-xl"
              />
            )}
          </div>
        )}
      </>
    );
  }
  if (a.kind === "IMAGE") {
    return (
      <>
        <button
          type="button"
          onClick={() => setZoom(true)}
          aria-label={t.zoomPicture(lang)}
          className="block overflow-hidden rounded-2xl border-[3px] border-white bg-white/10"
        >
          <img src={a.url} alt={a.name} className="max-h-[40vh] w-full object-contain" />
        </button>
        {zoom && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-icon-color/90 p-6"
            onClick={() => setZoom(false)}
          >
            <button
              type="button"
              aria-label={t.closePicture(lang)}
              onClick={() => setZoom(false)}
              className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-2xl text-white"
            >
              <MdClose />
            </button>
            <img src={a.url} alt={a.name} className="max-h-full max-w-full object-contain" />
          </div>
        )}
      </>
    );
  }
  if (a.kind === "PDF") {
    return (
      <>
        <button
          type="button"
          onClick={() => setPdfOpen(true)}
          className="flex items-center justify-center gap-2 rounded-2xl border border-white/30 bg-white/15 px-4 py-3 font-bold hover:bg-white/25"
        >
          <MdPictureAsPdf size={22} aria-hidden />
          <span className="min-w-0 truncate">{t.openPdf(lang)}</span>
        </button>
        {pdfOpen && (
          <PdfViewerSheet
            url={a.url}
            name={a.name}
            language={lang}
            onClose={() => setPdfOpen(false)}
          />
        )}
      </>
    );
  }
  return null;
}

export default function HostQuestion({
  lang,
  question,
  answeredCount,
  playerCount,
  remainingMs,
  totalMs,
  closed,
  onClip,
}: Props) {
  const reduceMotion = useReducedMotion();
  const seconds = Math.ceil(remainingMs / 1000);
  const urgent = !closed && seconds <= 3;
  const share = totalMs > 0 ? Math.min(1, remainingMs / totalMs) : 0;
  const media = !!question.attachment;
  const layout = choiceLayout(question.choices.length);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4">
      <div className="flex justify-end">
        <span className="rounded-full border border-white/30 bg-white/15 px-3 py-1 text-sm font-semibold">
          {t.answeredCount(lang, answeredCount, playerCount)}
        </span>
      </div>

      <div className={media ? "grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "flex flex-col"}>
        {media && (
          <div className="flex flex-col justify-center">
            <QuestionMedia lang={lang} question={question} onClip={onClip} />
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-3">
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { y: "-140%", rotate: -4, opacity: 0 }}
            animate={
              reduceMotion
                ? { opacity: 1 }
                : { y: ["-140%", "6%", "0%"], rotate: [-4, 1, 0], opacity: [0, 1, 1] }
            }
            transition={{ duration: 0.55, times: [0, 0.7, 1] }}
            className="max-h-[30vh] overflow-y-auto whitespace-pre-wrap break-words rounded-2xl bg-white px-5 py-4 text-center text-2xl font-bold text-icon-color sm:text-3xl"
          >
            <HostPrompt question={question} />
          </motion.div>

          <div className="flex items-center gap-3 text-2xl font-bold">
            <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/25">
              <div
                className={`h-full origin-left rounded-full ${urgent ? "bg-error-color" : "bg-warning-color"}`}
                style={{ transform: `scaleX(${share})`, transition: "transform 120ms linear" }}
              />
            </div>
            <motion.span
              className={`w-14 text-right tabular-nums ${urgent ? "text-warning-color" : ""}`}
              animate={urgent && !reduceMotion ? { scale: [1, 1.12, 1] } : { scale: 1 }}
              transition={urgent ? { duration: 0.5, repeat: Infinity } : undefined}
            >
              {closed ? 0 : seconds}
            </motion.span>
          </div>
          {closed && (
            <span className="self-center rounded-full bg-error-color px-4 py-1 text-lg font-bold">
              {t.timeUp(lang)}
            </span>
          )}
        </div>
      </div>

      {question.type === "FILL_BLANK" ? (
        <div className="flex flex-col items-center gap-3 py-4">
          <div className="flex flex-wrap justify-center gap-3">
            {Array.from({ length: Math.max(1, question.blankCount) }, (_, i) => (
              <span
                key={i}
                className="h-14 w-40 rounded-xl border-2 border-dashed border-white/60 bg-white/10"
              />
            ))}
          </div>
          <span className="text-lg font-semibold">{t.typeOnPhones(lang, question.blankCount)}</span>
        </div>
      ) : (
        <motion.ul
          className={layout.list}
          animate={closed && !reduceMotion ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
          transition={{ duration: 0.4 }}
        >
          {question.choices.map((choice, i) => {
            const style = choiceStyle(i);
            return (
              <motion.li
                key={i}
                initial={reduceMotion ? { opacity: 0 } : { scale: 0 }}
                animate={reduceMotion ? { opacity: 1 } : { scale: [0, 1.18, 1] }}
                transition={{ duration: 0.45, delay: 0.35 + Math.min(i, 7) * 0.14 }}
                className={`flex items-center gap-3 rounded-2xl border-b-[5px] border-black/20 font-bold text-white ${layout.item} ${style.className} ${closed ? "opacity-90" : ""}`}
              >
                <span className={`flex shrink-0 items-center justify-center rounded-lg bg-white/25 px-1.5 ${layout.badge}`}>
                  {style.letter}
                </span>
                <ChoiceLabel choice={choice} />
              </motion.li>
            );
          })}
        </motion.ul>
      )}
    </div>
  );
}
