import Link from "next/link";
import React, { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";
import {
  GetActiveLiveQuizService,
  type LiveQuizHostGame,
} from "../../services/live-quiz";
import { gameStillOpen } from "./endGame";
import { useEndLiveGame } from "./useEndLiveGame";

type Props = { lang: Language; assignmentId: string; subjectId: string };

/** The active game, unless it is already on its final screen (it is over). */
async function findOpenGame(assignmentId: string): Promise<LiveQuizHostGame | null> {
  const found = await GetActiveLiveQuizService(assignmentId);
  return found && gameStillOpen(found.state) ? found : null;
}

/**
 * Shown on the quiz editor while a live game of this quiz is still open:
 * Continue goes back to the host screen, End closes the game from here.
 */
export default function LiveGameStrip({ lang, assignmentId, subjectId }: Props) {
  const [game, setGame] = useState<LiveQuizHostGame | null>(null);
  const ender = useEndLiveGame(lang);

  useEffect(() => {
    let alive = true;
    setGame(null);
    findOpenGame(assignmentId)
      .then((found) => {
        if (alive) setGame(found);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [assignmentId]);

  const endGame = async () => {
    if (!game) return;
    const result = await ender.end(game);
    if (result === "ended") {
      setGame(null);
      return;
    }
    if (result === "gone") {
      // The server closed the socket: the game may already be over. Ask
      // again, so a game that is gone no longer shows Continue and End.
      const found = await findOpenGame(assignmentId).catch(() => game);
      setGame(found);
      if (!found) return;
    }
    if (result !== "cancelled") Swal.fire({ icon: "error", title: t.endFailed(lang) });
  };

  if (!game) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 border-b border-warning-color/30 bg-warning-color/10 px-4 py-2 font-Anuphan text-sm text-icon-color md:px-6"
    >
      {ender.element}
      <span className="min-w-0 flex-1 font-semibold">{t.liveStillOpen(lang)}</span>
      <Link
        href={`/subject/${subjectId}/quiz/${assignmentId}/live`}
        className="rounded-xl bg-primary-color px-4 py-1.5 font-semibold text-white hover:bg-primary-color-hover"
      >
        {t.continueGame(lang)}
      </Link>
      <button
        type="button"
        disabled={ender.ending}
        onClick={() => void endGame()}
        className="rounded-xl border border-error-color px-4 py-1.5 font-semibold text-error-color hover:bg-error-color/10 disabled:opacity-50"
      >
        {ender.ending ? t.endingGame(lang) : t.endGame(lang)}
      </button>
    </div>
  );
}
