import React, { useCallback, useEffect, useRef, useState } from "react";
import type { Language } from "../../interfaces";
import type { LiveQuizHostGame } from "../../services/live-quiz";
import { askEndGame } from "./EndGameDialog";
import { readyToAskEnd } from "./endGame";
import { useLiveQuizHost } from "./useLiveQuizHost";

/**
 * 'ended': the game was ended. 'cancelled': the teacher backed out.
 * 'failed': the end was refused. 'gone': the server closed the connection
 * (the game may already be over).
 */
export type EndLiveResult = "ended" | "cancelled" | "failed" | "gone";

/** How long to wait for the game's state before reporting 'failed'. */
const END_CONNECT_TIMEOUT_MS = 10_000;

/**
 * Opens a host socket for one game, asks how to end it (askEndGame, with the
 * save question of design 6.5) and ends it. Mounted fresh per request, so it
 * never reads the status of an earlier socket.
 */
function Ender({
  lang,
  game,
  onDone,
}: {
  lang: Language;
  game: LiveQuizHostGame;
  onDone: (result: EndLiveResult) => void;
}) {
  const host = useLiveQuizHost(game.hostTicket);
  const handled = useRef(false);

  // A socket that never connects (server down, network drop) stays
  // 'reconnecting': give up after a while so the caller unlocks.
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (handled.current) return;
      handled.current = true;
      onDone("failed");
    }, END_CONNECT_TIMEOUT_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (handled.current) return;
    if (host.status === "gone") {
      handled.current = true;
      onDone("gone");
      return;
    }
    if (host.status !== "live" || !host.state) return;
    if (!readyToAskEnd(host.state, host.final)) return;
    handled.current = true;
    const state = host.state;
    const final = host.final;
    (async () => {
      const choice = await askEndGame(lang, state, final);
      if (!choice) return onDone("cancelled");
      const ack = await host.act("end", choice.save);
      onDone(ack.ok ? "ended" : "failed");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host.status, host.state, host.final]);

  return null;
}

/**
 * Ends an open live game the same way from anywhere (the strip on the quiz
 * editor, the set-up sheet before a new game). Render `element`.
 */
export function useEndLiveGame(lang: Language): {
  ending: boolean;
  end: (game: LiveQuizHostGame) => Promise<EndLiveResult>;
  element: React.ReactNode;
} {
  const [job, setJob] = useState<{
    id: number;
    game: LiveQuizHostGame;
    resolve: (r: EndLiveResult) => void;
  } | null>(null);
  const nextId = useRef(0);

  const end = useCallback(
    (game: LiveQuizHostGame) =>
      new Promise<EndLiveResult>((resolve) => {
        nextId.current += 1;
        setJob({ id: nextId.current, game, resolve });
      }),
    [],
  );

  const element = job ? (
    <Ender
      key={job.id}
      lang={lang}
      game={job.game}
      onDone={(result) => {
        setJob(null);
        job.resolve(result);
      }}
    />
  ) : null;

  return { ending: job !== null, end, element };
}
