import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import React from "react";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";
import type { LiveAccess, LiveFinal, LiveStanding } from "../../interfaces/LiveQuiz";
import LiveAvatar from "./LiveAvatar";

type Props = {
  lang: Language;
  title: string;
  final: LiveFinal | null;
  access: LiveAccess;
  /** A TIME or POINTS game: its scores never go to the Grade table. */
  repeating?: boolean;
  subjectId: string;
  assignmentId: string;
  /** Offered for a class game at final whose scores were not saved (design 6.5). */
  onSave?: () => void;
  saving?: boolean;
};

// Podium order on screen: 2nd, 1st, 3rd. Rise order: 3rd, 2nd, 1st.
const PODIUM = [
  { place: 2, height: "h-32", delay: 0.6, color: "bg-white/80" },
  { place: 1, height: "h-44", delay: 1.2, color: "bg-warning-color" },
  { place: 3, height: "h-24", delay: 0, color: "bg-white/60" },
];

function Step({
  lang,
  standing,
  height,
  delay,
  color,
  reduceMotion,
}: {
  lang: Language;
  standing: LiveStanding | undefined;
  height: string;
  delay: number;
  color: string;
  reduceMotion: boolean;
}) {
  if (!standing) return <div className="w-28 sm:w-36" />;
  return (
    <motion.div
      className="flex w-28 flex-col items-center gap-2 sm:w-36"
      initial={reduceMotion ? { opacity: 0 } : { y: 80, opacity: 0 }}
      animate={reduceMotion ? { opacity: 1 } : { y: 0, opacity: 1 }}
      transition={{ duration: 0.5, delay, ease: "easeOut" }}
    >
      <LiveAvatar
        photo={standing.photo}
        name={standing.name}
        id={standing.playerId}
        mood="happy"
        size={standing.place === 1 ? 88 : 68}
      />
      <span className="w-full truncate text-center font-bold">{standing.name}</span>
      <span className="text-sm tabular-nums opacity-90">
        {t.points(lang, standing.gameScore)}
      </span>
      <div
        className={`flex w-full items-start justify-center rounded-t-2xl pt-2 text-4xl font-bold text-icon-color ${height} ${color}`}
      >
        {standing.place}
      </div>
    </motion.div>
  );
}

export default function HostFinal({
  lang,
  title,
  final,
  access,
  repeating = false,
  subjectId,
  assignmentId,
  onSave,
  saving = false,
}: Props) {
  const reduceMotion = useReducedMotion() ?? false;
  const standings = final?.standings ?? [];
  const byPlace = (place: number) => standings.find((s) => s.place === place);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center gap-5">
      <div className="text-center">
        <h1 className="text-3xl font-bold">{t.finalTitle(lang)}</h1>
        <p className="opacity-90">{title}</p>
      </div>

      <div className="flex items-end justify-center gap-3">
        {PODIUM.map((p) => (
          <Step
            key={p.place}
            lang={lang}
            standing={byPlace(p.place)}
            height={p.height}
            delay={p.delay}
            color={p.color}
            reduceMotion={reduceMotion}
          />
        ))}
      </div>

      {standings.length > 3 && (
        <ol className="flex w-full flex-col gap-2">
          {standings.slice(3).map((s) => (
            <li
              key={s.playerId}
              className="flex items-center gap-3 rounded-xl bg-white px-4 py-2 font-bold text-icon-color"
            >
              <span className="w-8 shrink-0 text-icon-color/50">{s.place}</span>
              <LiveAvatar photo={s.photo} name={s.name} id={s.playerId} size={36} />
              <span className="min-w-0 flex-1 truncate">{s.name}</span>
              <span className="shrink-0 tabular-nums">{s.gameScore.toLocaleString()}</span>
            </li>
          ))}
        </ol>
      )}

      {final && (
        <p className="rounded-xl bg-white/15 px-4 py-2 text-center font-semibold">
          {access === "PUBLIC"
            ? t.gradesPublic(lang)
            : repeating
              ? t.gradesNotInTable(lang)
              : final.gradesSaved
              ? t.gradesSaved(lang)
              : t.gradesNotSaved(lang)}
          {access === "SUBJECT" && final.grades && !repeating && (
            <span className="mt-0.5 block text-sm font-normal text-white/80">
              {t.gradeCounts(
                lang,
                final.grades.written,
                final.grades.kept,
                final.grades.notGraded,
              )}
            </span>
          )}
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-3 pb-2">
        {onSave && final && !final.gradesSaved && access === "SUBJECT" && !repeating && (
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="rounded-2xl border-b-4 border-icon-color/25 bg-warning-color px-6 py-3 font-bold text-icon-color active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? t.savingScores(lang) : t.saveScores(lang)}
          </button>
        )}
        {final?.gradesSaved && access === "SUBJECT" && !repeating && (
          <Link
            href={`/subject/${subjectId}?menu=Grade`}
            className="rounded-2xl border-b-4 border-icon-color/25 bg-warning-color px-6 py-3 font-bold text-icon-color"
          >
            {t.openGrades(lang)}
          </Link>
        )}
        <Link
          href={`/subject/${subjectId}/quiz/${assignmentId}`}
          className="rounded-2xl border border-white/30 bg-white/15 px-6 py-3 font-bold hover:bg-white/25"
        >
          {t.backToQuiz(lang)}
        </Link>
      </div>
    </div>
  );
}
