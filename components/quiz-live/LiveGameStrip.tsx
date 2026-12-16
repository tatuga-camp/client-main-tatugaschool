import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";
import {
  GetActiveLiveQuizService,
  type LiveQuizHostGame,
} from "../../services/live-quiz";
import { askEndGame } from "./EndGameDialog";
import { useLiveQuizHost } from "./useLiveQuizHost";

type Props = { lang: Language; assignmentId: string; subjectId: string };

/**
 * Shown on the quiz editor while a live game of this quiz is still open:
 * Continue goes back to the host screen, End closes the game from here.
 */
export default function LiveGameStrip({ lang, assignmentId, subjectId }: Props) {
  const [game, setGame] = useState<LiveQuizHostGame | null>(null);
  const [ending, setEnding] = useState(false);

  useEffect(() => {
    let alive = true;
    setGame(null);
    GetActiveLiveQuizService(assignmentId)
      .then((found) => {
        if (alive) setGame(found);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [assignmentId]);

  // The socket opens only when the teacher presses End.
  const host = useLiveQuizHost(ending && game ? game.hostTicket : null);
  const handled = useRef(false);
  useEffect(() => {
    if (!ending || handled.current) return;
    if (host.status === "gone") {
      handled.current = true;
      setEnding(false);
      Swal.fire({ icon: "error", title: t.endFailed(lang) });
      return;
    }
    if (host.status !== "live" || !host.state) return;
    handled.current = true;
    (async () => {
      const choice = await askEndGame(lang, host.state!);
      if (!choice) {
        setEnding(false);
        return;
      }
      const ack = await host.act("end", choice.save);
      if (ack.ok) setGame(null);
      else Swal.fire({ icon: "error", title: t.endFailed(lang) });
      setEnding(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ending, host.status, host.state]);

  if (!game) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 border-b border-warning-color/30 bg-warning-color/10 px-4 py-2 font-Anuphan text-sm text-icon-color md:px-6"
    >
      <span className="min-w-0 flex-1 font-semibold">{t.liveStillOpen(lang)}</span>
      <Link
        href={`/subject/${subjectId}/quiz/${assignmentId}/live`}
        className="rounded-xl bg-primary-color px-4 py-1.5 font-semibold text-white hover:bg-primary-color-hover"
      >
        {t.continueGame(lang)}
      </Link>
      <button
        type="button"
        disabled={ending}
        onClick={() => {
          handled.current = false;
          setEnding(true);
        }}
        className="rounded-xl border border-error-color px-4 py-1.5 font-semibold text-error-color hover:bg-error-color/10 disabled:opacity-50"
      >
        {ending ? t.endingGame(lang) : t.endGame(lang)}
      </button>
    </div>
  );
}
