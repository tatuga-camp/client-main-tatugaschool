import { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import LoadingSpinner from "../../../../../components/common/LoadingSpinner";
import { askEndGame } from "../../../../../components/quiz-live/EndGameDialog";
import HostBoard from "../../../../../components/quiz-live/HostBoard";
import HostFinal from "../../../../../components/quiz-live/HostFinal";
import HostIntro from "../../../../../components/quiz-live/HostIntro";
import HostLobby from "../../../../../components/quiz-live/HostLobby";
import HostQuestion from "../../../../../components/quiz-live/HostQuestion";
import HostReveal from "../../../../../components/quiz-live/HostReveal";
import HostStage from "../../../../../components/quiz-live/HostStage";
import HostWatch from "../../../../../components/quiz-live/HostWatch";
import { canSendNext, canSkip } from "../../../../../components/quiz-live/hostAction";
import {
  everyoneAnswered as allAnswered,
  graceOver,
  remainingMs,
} from "../../../../../components/quiz-live/liveClock";
import { ticksFor } from "../../../../../components/quiz-live/sound/liveSfx";
import { useLiveSound } from "../../../../../components/quiz-live/sound/useLiveSound";
import { useLiveQuizHost } from "../../../../../components/quiz-live/useLiveQuizHost";
import { quizLiveLanguage as t } from "../../../../../data/languages";
import type { LiveState } from "../../../../../interfaces/LiveQuiz";
import { useGetLanguage } from "../../../../../react-query";
import {
  GetActiveLiveQuizService,
  type LiveQuizHostGame,
} from "../../../../../services/live-quiz";

const INTRO_MS = 3000;
const CLOSED_MS = 1200;

/** One scene per step; open, closed and reveal share the question's scene. */
function sceneOf(state: LiveState): string {
  switch (state.phase) {
    case "open":
    case "closed":
    case "reveal":
      return `question:${state.questionIndex}`;
    case "intro":
    case "watch":
    case "board":
      return `${state.phase}:${state.questionIndex}`;
    default:
      return state.phase;
  }
}

export default function LiveQuizHostPage({
  subjectId,
  assignmentId,
}: {
  subjectId: string;
  assignmentId: string;
}) {
  const router = useRouter();
  const language = useGetLanguage();
  const lang = language.data ?? "en";
  const quizUrl = `/subject/${subjectId}/quiz/${assignmentId}`;
  const [game, setGame] = useState<LiveQuizHostGame | null>(null);

  useEffect(() => {
    let alive = true;
    GetActiveLiveQuizService(assignmentId)
      .then((found) => {
        if (!alive) return;
        if (found) setGame(found);
        else router.replace(quizUrl);
      })
      .catch(() => {
        if (alive) router.replace(quizUrl);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId]);

  const host = useLiveQuizHost(game?.hostTicket ?? null);
  const { state, status, players, reveal, final, offset, act, kick, setSound } = host;

  // Sound: the server's setting, shown at once when the teacher flips it.
  const [soundOn, setSoundOn] = useState(true);
  const serverSound = state?.settings.sound;
  useEffect(() => {
    if (serverSound !== undefined) setSoundOn(serverSound);
  }, [serverSound]);
  const sfx = useLiveSound(soundOn);

  // Browsers allow audio only after a gesture: unlock on the first one.
  useEffect(() => {
    const unlock = () => sfx.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [sfx]);

  const phaseKey = state ? `${state.phase}:${state.questionIndex}` : "";
  const sceneKey = state ? sceneOf(state) : "";
  const paused = state?.paused ?? false;
  const connected = status === "live";

  // ---- Next and Skip: at most one per phase from this screen. Each carries
  // the step it was sent from, so the server moves the game once even when
  // another host tab sends for the same step (spec 8.3). Nothing moves the
  // game on while it is paused: only Resume, Skip or End. ----
  const sentFor = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stepPhase = state?.phase;
  const stepIndex = state?.questionIndex;
  const send = useCallback((action: "next" | "skip") => {
    if (!phaseKey || stepPhase === undefined || stepIndex === undefined) return;
    if (sentFor.current === phaseKey) return;
    sentFor.current = phaseKey;
    setBusy(true);
    act(action, undefined, { phase: stepPhase, questionIndex: stepIndex })
      .then((ack) => {
        // "phase" means the game already moved on (another tab, a double
        // click): nothing to retry. Anything else may be tried again.
        if (!ack.ok && ack.reason !== "phase" && sentFor.current === phaseKey) {
          sentFor.current = null;
        }
      })
      .finally(() => setBusy(false));
  }, [act, phaseKey, stepPhase, stepIndex]);
  // Depends on `paused` only, not the whole state, so the auto-next timers
  // do not restart on every state broadcast.
  const advance = useCallback(() => {
    if (canSendNext({ paused })) send("next");
  }, [send, paused]);
  const skip = useCallback(() => {
    if (stepPhase && canSkip(stepPhase)) send("skip");
  }, [send, stepPhase]);

  // ---- Clock for the open question ----
  const [now, setNow] = useState(() => Date.now());
  const isOpen = state?.phase === "open";
  useEffect(() => {
    if (!isOpen) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [isOpen]);
  // Read the clock at render time: `now` only drives the re-render, and is
  // stale for the first render of a new question.
  const clientNow = Math.max(now, Date.now());
  const left = state && isOpen ? remainingMs(state.deadlineAt, offset, clientNow) : 0;
  // The screen shows 0 during the late grace; answers still count meanwhile.
  const timeUp = !!state && isOpen && graceOver(state.deadlineAt, offset, clientNow);
  const totalMs =
    state?.openedAt != null && state.deadlineAt != null
      ? state.deadlineAt - state.openedAt
      : 0;

  // ---- Automatic Next: intro after 3 s, closed after 1.2 s ----
  const phase = state?.phase;
  useEffect(() => {
    if (!connected || paused) return;
    const wait = phase === "intro" ? INTRO_MS : phase === "closed" ? CLOSED_MS : null;
    if (wait === null) return;
    const id = window.setTimeout(advance, wait);
    return () => window.clearTimeout(id);
  }, [phase, phaseKey, connected, paused, advance]);

  // ---- Automatic Next: open closes 500 ms after 0 s (late grace, spec 6.2)
  // or at once when every player has answered (answeredCount === playerCount) ----
  const everyoneAnswered = !!state && allAnswered(state.playerCount, state.answeredCount);
  useEffect(() => {
    if (!isOpen || !connected || paused) return;
    if (state?.deadlineAt != null && (timeUp || everyoneAnswered)) advance();
  }, [isOpen, connected, paused, timeUp, everyoneAnswered, advance, state?.deadlineAt]);

  // ---- Countdown ticks: one per second, three per second in the last 3 ----
  const lastTick = useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen || paused) {
      lastTick.current = null;
      return;
    }
    const kind = ticksFor(Math.ceil(left / 1000));
    if (!kind) return;
    const bucket =
      kind === "tickFast" ? `f${Math.ceil(left / 333)}` : `s${Math.ceil(left / 1000)}`;
    if (lastTick.current === null) {
      lastTick.current = bucket;
      return;
    }
    if (bucket !== lastTick.current) {
      lastTick.current = bucket;
      sfx.play(kind);
    }
  }, [isOpen, paused, left, sfx]);

  // ---- Sounds for scene and phase changes ----
  const lastScene = useRef<string | null>(null);
  useEffect(() => {
    if (!sceneKey) return;
    if (lastScene.current !== null && lastScene.current !== sceneKey) sfx.play("whoosh");
    lastScene.current = sceneKey;
  }, [sceneKey, sfx]);

  const choiceCount = state?.question?.type === "FILL_BLANK" ? 0 : state?.question?.choices.length ?? 0;
  useEffect(() => {
    if (!phase) return;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    switch (phase) {
      case "intro":
        sfx.stopMusic();
        break;
      case "watch":
        // Game music pauses while a clip plays.
        sfx.stopMusic();
        break;
      case "open":
        for (let i = 0; i < Math.min(choiceCount, 8); i++) {
          later(() => sfx.play("choice", i), 350 + i * 140);
        }
        later(() => sfx.startMusic(), 900);
        break;
      case "closed":
        sfx.play("timeUp");
        break;
      case "reveal":
        sfx.play("right");
        break;
      case "final":
        sfx.play("fanfare");
        break;
      case "ended":
        sfx.stopMusic();
        break;
    }
    return () => timers.forEach((id) => window.clearTimeout(id));
    // Only a new phase plays its cue; the choice count belongs to that phase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phaseKey, sfx]);

  // The 3-2-1 beeps follow the on-screen countdown: a pause stops them and a
  // resume starts the countdown over, as the auto-next wait does.
  useEffect(() => {
    if (phase !== "intro" || paused) return;
    const timers = [0, 900, 1800].map((ms) => window.setTimeout(() => sfx.play("beep"), ms));
    timers.push(window.setTimeout(() => sfx.play("go"), 2700));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [phaseKey, phase, paused, sfx]);

  // Pause stops the music; resuming an open question, or turning sound back
  // on during one, brings it back.
  useEffect(() => {
    if (paused) sfx.stopMusic();
    else if (isOpen && soundOn && !sfx.isMusicPlaying()) sfx.startMusic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, soundOn]);

  // A soft pop for each player who joins the lobby, higher each time.
  const seenPlayers = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (phase !== "lobby") return;
    if (seenPlayers.current === null) {
      seenPlayers.current = new Set(players.map((p) => p.id));
      return;
    }
    const seen = seenPlayers.current;
    for (const p of players) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        sfx.play("join", seen.size - 1);
      }
    }
  }, [players, phase, sfx]);

  const onSlide = useCallback(
    (moved: number) => {
      for (let i = 0; i < moved; i++) window.setTimeout(() => sfx.play("swish"), i * 90);
      window.setTimeout(() => sfx.play("fanfare"), 900);
    },
    [sfx],
  );

  // ---- Space bar = Next where the teacher drives (lobby, reveal, board) ----
  const canPlayersStart = (state?.playerCount ?? 0) > 0;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.key !== " ") return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest("button, a, input, textarea, select, [contenteditable]")) return;
      if (phase === "reveal" || phase === "board" || (phase === "lobby" && canPlayersStart)) {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, canPlayersStart, advance]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSound(next).then((ack) => {
      if (!ack.ok) setSoundOn(!next);
    });
  };

  const endGame = async () => {
    if (!state) return;
    const choice = await askEndGame(lang, state);
    if (choice) await act("end", choice.save);
  };

  const removePlayer = async (playerId: string) => {
    const ack = await kick(playerId);
    if (!ack.ok) {
      Swal.fire({ icon: "error", title: t.kickFailed(lang) });
    }
  };

  if (status === "gone") {
    return (
      <Centered>
        <p className="text-xl font-semibold">{t.connectionLost(lang)}</p>
        <Link
          href={quizUrl}
          className="rounded-2xl border-b-4 border-icon-color/25 bg-warning-color px-6 py-3 font-bold text-icon-color"
        >
          {t.backToQuiz(lang)}
        </Link>
      </Centered>
    );
  }

  if (!game || !state) {
    return (
      <Centered>
        <LoadingSpinner />
        <p className="text-lg font-semibold">{t.loadingGame(lang)}</p>
      </Centered>
    );
  }

  const q = state.question;
  let scene: React.ReactNode = null;
  switch (state.phase) {
    case "lobby":
      scene = (
        <HostLobby
          lang={lang}
          title={state.title}
          code={game.code}
          token={game.token}
          players={players}
          starting={busy}
          onKick={removePlayer}
          onStart={() => {
            sfx.unlock();
            advance();
          }}
        />
      );
      break;
    case "intro":
      scene = (
        <HostIntro
          lang={lang}
          questionNumber={state.questionIndex + 1}
          questionCount={state.questionCount}
          paused={paused}
        />
      );
      break;
    case "watch":
      if (q) scene = <HostWatch lang={lang} question={q} onDone={advance} />;
      break;
    case "open":
    case "closed":
      if (q)
        scene = (
          <HostQuestion
            lang={lang}
            question={q}
            answeredCount={state.answeredCount}
            playerCount={state.playerCount}
            remainingMs={state.phase === "open" ? left : 0}
            totalMs={totalMs}
            closed={state.phase === "closed"}
          />
        );
      break;
    case "reveal":
      if (q)
        scene = (
          <HostReveal
            lang={lang}
            question={q}
            reveal={reveal && reveal.questionIndex === state.questionIndex ? reveal : null}
            onNext={advance}
            busy={busy}
          />
        );
      break;
    case "board":
      scene = (
        <HostBoard
          lang={lang}
          questionNumber={state.questionIndex + 1}
          top={reveal?.top ?? []}
          onNext={advance}
          busy={busy}
          onSlide={onSlide}
        />
      );
      break;
    case "final":
    case "ended":
      scene = final ? (
        <HostFinal
          lang={lang}
          title={state.title}
          final={final}
          access={state.settings.access}
          subjectId={subjectId}
          assignmentId={assignmentId}
        />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <p className="text-2xl font-bold">{t.gameEnded(lang)}</p>
          <Link
            href={quizUrl}
            className="rounded-2xl border border-white/30 bg-white/15 px-6 py-3 font-bold"
          >
            {t.backToQuiz(lang)}
          </Link>
        </div>
      );
      break;
  }

  return (
    <>
      <Head>
        <title>{`${t.playLive(lang)} · ${state.title}`}</title>
      </Head>
      <HostStage
        lang={lang}
        state={state}
        status={status}
        sceneKey={sceneKey}
        soundOn={soundOn}
        onToggleSound={toggleSound}
        onPause={() => void act("pause")}
        onSkip={skip}
        onResume={() => void act("resume")}
        onEnd={() => void endGame()}
        players={players}
        onKick={removePlayer}
      >
        {scene}
      </HostStage>
    </>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-primary-color bg-gradient-to-br from-icon-color/40 via-transparent to-white/15 p-6 text-center font-Anuphan text-white">
      {children}
    </div>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const params = ctx.params;
  if (!params?.subjectId || !params?.assignmentId) return { notFound: true };
  return {
    props: { subjectId: params.subjectId, assignmentId: params.assignmentId },
  };
};
