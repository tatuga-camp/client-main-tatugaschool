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
import HostPlay from "../../../../../components/quiz-live/HostPlay";
import HostQuestion from "../../../../../components/quiz-live/HostQuestion";
import HostReveal from "../../../../../components/quiz-live/HostReveal";
import HostStage from "../../../../../components/quiz-live/HostStage";
import HostWatch from "../../../../../components/quiz-live/HostWatch";
import { canSaveAtFinal, failedSaveOnLoad } from "../../../../../components/quiz-live/endGame";
import { isPlay, savesGrades } from "../../../../../components/quiz-live/liveSetup";
import { afterAck, canSendNext, canSkip } from "../../../../../components/quiz-live/hostAction";
import PrankBanner from "../../../../../components/quiz-live/PrankBanner";
import { showsBanners } from "../../../../../components/quiz-live/prankQueue";
import { countdown, shouldSendTimeUp } from "../../../../../components/quiz-live/playBoard";
import KickConfirm from "../../../../../components/quiz-live/KickConfirm";
import {
  type LastLiveGame,
  readLastGame,
  writeLastGame,
} from "../../../../../components/quiz-live/lastGame";
import {
  everyoneAnswered as allAnswered,
  graceOver,
  remainingMs,
} from "../../../../../components/quiz-live/liveClock";
import { ticksFor } from "../../../../../components/quiz-live/sound/liveSfx";
import { useLiveSound } from "../../../../../components/quiz-live/sound/useLiveSound";
import { useLiveQuizHost } from "../../../../../components/quiz-live/useLiveQuizHost";
import { quizLiveLanguage as t } from "../../../../../data/languages";
import type { LiveFinal, LivePlayer, LiveState } from "../../../../../interfaces/LiveQuiz";
import { useGetLanguage } from "../../../../../react-query";
import {
  GetActiveLiveQuizService,
  GetLiveQuizResultsService,
  type LiveQuizHostGame,
} from "../../../../../services/live-quiz";

const INTRO_MS = 3000;
const CLOSED_MS = 1200;
/** Wait before an automatic Next that failed (timeout, server error) is sent again. */
const RETRY_MS = 1000;
/**
 * After a 'phase' refusal, how long the step may stay the same before this
 * screen may send for it again (the refusal was a rate limit, or Start just
 * after the last player left, not a game that moved on).
 */
const PHASE_RECHECK_MS = 1000;
/** How long the page waits for a first state before saying the server cannot be reached. */
const NO_STATE_MS = 10000;

/**
 * One scene per step; open, closed and reveal share the question's scene, and
 * final and ended share the results scene (ending at final does not replay it).
 */
function sceneOf(state: LiveState): string {
  switch (state.phase) {
    case "final":
    case "ended":
      return "final";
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
  // The results of this assignment's last game, read from the results route
  // without a socket when `active` finds no game (it was ended, or expired).
  const [stored, setStored] = useState<(LastLiveGame & { final: LiveFinal }) | null>(null);

  useEffect(() => {
    let alive = true;
    const leave = () => {
      if (alive) router.replace(quizUrl);
    };
    GetActiveLiveQuizService(assignmentId)
      .then(async (found) => {
        if (!alive) return;
        if (found) {
          setGame(found);
          return;
        }
        const last = readLastGame(assignmentId);
        if (!last) return leave();
        const results = await GetLiveQuizResultsService(last.gameId);
        if (alive) setStored({ ...last, final: results });
      })
      .catch(leave);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId]);

  const host = useLiveQuizHost(game?.hostTicket ?? null);
  const {
    state,
    status,
    players,
    reveal,
    final,
    items,
    banners,
    scores,
    offset,
    act,
    kick,
    setSound,
    timeUp: sendTimeUp,
  } = host;

  // Remember this game for the reload fallback above.
  const gameId = game?.gameId;
  const stateTitle = state?.title;
  const stateAccess = state?.settings.access;
  const statePlay = state ? isPlay(state.settings) : false;
  const stateSaves = state ? savesGrades(state.settings) : false;
  useEffect(() => {
    if (gameId && stateTitle !== undefined && stateAccess) {
      writeLastGame(assignmentId, {
        gameId,
        title: stateTitle,
        access: stateAccess,
        ...(statePlay ? { play: true } : {}),
      });
    }
  }, [assignmentId, gameId, stateTitle, stateAccess, statePlay]);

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

  // A socket that never gets through (WebSockets blocked, server down) leaves
  // no state to draw: after a while say so, while the socket keeps trying.
  const [noState, setNoState] = useState(false);
  const waitingForState = !!game && !state && status !== "live" && status !== "gone";
  useEffect(() => {
    if (!waitingForState) {
      setNoState(false);
      return;
    }
    const id = window.setTimeout(() => setNoState(true), NO_STATE_MS);
    return () => window.clearTimeout(id);
  }, [waitingForState]);

  // ---- Next and Skip: at most one per phase from this screen. Each carries
  // the step it was sent from, so the server moves the game once even when
  // another host tab sends for the same step (spec 8.3). Nothing moves the
  // game on while it is paused: only Resume, Skip or End. ----
  const sentFor = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Bumped when an automatic Next failed for a reason other than 'phase', so
  // the auto-next effects below run again for the same step.
  const [retry, setRetry] = useState<{ key: string; n: number }>({ key: "", n: 0 });
  const stepPhase = state?.phase;
  const stepIndex = state?.questionIndex;
  const currentKey = useRef(phaseKey);
  currentKey.current = phaseKey;
  const send = useCallback((action: "next" | "skip") => {
    if (!phaseKey || stepPhase === undefined || stepIndex === undefined) return;
    if (sentFor.current === phaseKey) return;
    sentFor.current = phaseKey;
    setBusy(true);
    // Bumping `retry` reruns the auto-next effects for this step.
    const bumpRetry = () => setRetry((r) => ({ key: phaseKey, n: r.n + 1 }));
    act(action, undefined, { phase: stepPhase, questionIndex: stepIndex })
      .then((ack) => {
        const next = afterAck(ack);
        if (next === "done" || sentFor.current !== phaseKey) return;
        if (next === "retry") {
          // Timeout or server error: send again after a short wait.
          sentFor.current = null;
          if (action === "next") window.setTimeout(bumpRetry, RETRY_MS);
          return;
        }
        // "phase" usually means the game already moved on (another tab, a
        // double click). If the step is still the same a moment later it was
        // a refusal instead (rate limit, no players left): allow sending again.
        window.setTimeout(() => {
          if (sentFor.current !== phaseKey || currentKey.current !== phaseKey) return;
          sentFor.current = null;
          if (action === "next") bumpRetry();
        }, PHASE_RECHECK_MS);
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

  // ---- Clock for the open question, and for a Play game's countdown ----
  const [now, setNow] = useState(() => Date.now());
  const isOpen = state?.phase === "open";
  const isPlaying = state?.phase === "play";
  useEffect(() => {
    if (!isOpen && !isPlaying) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), isOpen ? 100 : 250);
    return () => window.clearInterval(id);
  }, [isOpen, isPlaying]);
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

  // ---- Play, TIME: the game ends without a server timer. When this
  // screen's countdown reaches 0 it sends play:time, and again every 2 s
  // until the phase moves (design 4.4). ----
  const playClock = state && isPlaying ? countdown(state.endsAt, clientNow, offset) : null;
  const playMsLeft = playClock?.msLeft ?? null;
  const timeUpSentAt = useRef<number | null>(null);
  useEffect(() => {
    timeUpSentAt.current = null;
  }, [phaseKey]);
  useEffect(() => {
    if (!isPlaying || !connected || playMsLeft === null) return;
    const at = Date.now();
    if (!shouldSendTimeUp(playMsLeft, timeUpSentAt.current, at)) return;
    timeUpSentAt.current = at;
    sendTimeUp();
  }, [isPlaying, connected, playMsLeft, now, sendTimeUp]);

  // ---- Automatic Next: intro after 3 s, closed after 1.2 s ----
  const phase = state?.phase;
  useEffect(() => {
    if (!connected || paused) return;
    const base = phase === "intro" ? INTRO_MS : phase === "closed" ? CLOSED_MS : null;
    if (base === null) return;
    // A retry has already waited RETRY_MS: send at once.
    const wait = retry.key === phaseKey ? 0 : base;
    const id = window.setTimeout(advance, wait);
    return () => window.clearTimeout(id);
  }, [phase, phaseKey, connected, paused, advance, retry]);

  // ---- Automatic Next: open closes 500 ms after 0 s (late grace, spec 6.2)
  // or at once when every connected player has answered (waitingCount === 0) ----
  const everyoneAnswered = !!state && allAnswered(state.waitingCount, state.answeredCount);
  useEffect(() => {
    if (!isOpen || !connected || paused) return;
    if (state?.deadlineAt != null && (timeUp || everyoneAnswered)) advance();
  }, [isOpen, connected, paused, timeUp, everyoneAnswered, advance, state?.deadlineAt, retry]);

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
      case "play":
        // After the scene's whoosh, which stops the music.
        later(() => sfx.startMusic(), 600);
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
  // on during one (or during a Play game), brings it back.
  useEffect(() => {
    if (paused) sfx.stopMusic();
    else if ((isOpen || isPlaying) && soundOn && !sfx.isMusicPlaying()) sfx.startMusic();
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

  // A clip replayed during the question pauses the game music (design 6.3).
  const onClip = useCallback(
    (open: boolean) => {
      if (open) sfx.stopMusic();
      else if (isOpen && soundOn && !paused && !sfx.isMusicPlaying()) sfx.startMusic();
    },
    [sfx, isOpen, soundOn, paused],
  );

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
      // A held space bar would send Next again for the step it moved to.
      if (e.repeat) return;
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

  // The server acks an end whose grade write failed and reports it in the
  // `final` that follows (gradesSaved: false), keeping the game at ended so
  // `end` with save can be sent again. Remember that the teacher asked to save,
  // and which `final` was shown then, to tell a failed save from Don't save.
  const [saveAsked, setSaveAsked] = useState(false);
  const finalRef = useRef(final);
  finalRef.current = final;
  const finalAtAsk = useRef<LiveFinal | null>(null);
  const markSaveAsked = () => {
    finalAtAsk.current = finalRef.current;
    setSaveAsked(true);
  };
  // A reload loses saveAsked: a class game whose first state is ended was
  // kept by the server only because its save failed, so offer the retry.
  const firstStateSeen = useRef(false);
  useEffect(() => {
    if (!state || firstStateSeen.current) return;
    firstStateSeen.current = true;
    if (failedSaveOnLoad(state)) setSaveAsked(true);
  }, [state]);
  useEffect(() => {
    if (!saveAsked || !final || final.gradesSaved || !stateSaves) return;
    if (final === finalAtAsk.current) return;
    finalAtAsk.current = final;
    Swal.fire({ icon: "error", title: t.gradesNotSavedRetry(lang) });
  }, [final, saveAsked, stateSaves, lang]);

  const endGame = async () => {
    if (!state) return;
    const choice = await askEndGame(lang, state, final);
    if (!choice) return;
    if (choice.save) markSaveAsked();
    const ack = await act("end", choice.save);
    if (!ack.ok) Swal.fire({ icon: "error", title: t.endFailed(lang) });
  };
  // Pause and Resume tell the teacher when the server did not take them.
  const pauseOrResume = async (action: "pause" | "resume") => {
    const ack = await act(action);
    if (!ack.ok) {
      Swal.fire({
        icon: "error",
        title: action === "pause" ? t.pauseFailed(lang) : t.resumeFailed(lang),
      });
    }
  };

  // Save at the final screen (design 6.5): the teacher is asked first, with
  // Don't save as the default and the note that skipped questions count as
  // zero; ending from final with save:true writes the grades, and the `final`
  // event that follows says gradesSaved. At ended the button is a retry of a
  // save already asked for, sent without asking again.
  const [saving, setSaving] = useState(false);
  const saveAtFinal = async () => {
    if (!state) return;
    let save = true;
    if (state.phase === "final") {
      const choice = await askEndGame(lang, state, final);
      if (!choice) return;
      save = choice.save;
    }
    if (save) markSaveAsked();
    setSaving(true);
    const ack = await act("end", save);
    setSaving(false);
    if (!ack.ok) Swal.fire({ icon: "error", title: save ? t.saveFailed(lang) : t.endFailed(lang) });
  };

  // Removing a player is asked first: it bans them from the game and its grade.
  const [kickTarget, setKickTarget] = useState<LivePlayer | null>(null);
  const askKick = (playerId: string) => {
    const p = players.find((x) => x.id === playerId);
    if (p) setKickTarget(p);
  };
  const cancelKick = useCallback(() => setKickTarget(null), []);
  const confirmKick = async () => {
    const target = kickTarget;
    setKickTarget(null);
    if (!target) return;
    const ack = await kick(target.id);
    if (!ack.ok) {
      Swal.fire({ icon: "error", title: t.kickFailed(lang) });
    }
  };

  if (stored && !game) {
    return (
      <>
        <Head>
          <title>{`${t.playLive(lang)} · ${stored.title}`}</title>
        </Head>
        <div className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-primary-color bg-gradient-to-br from-icon-color/40 via-transparent to-white/15 px-4 py-6 font-Anuphan text-white sm:px-8">
          <HostFinal
            lang={lang}
            title={stored.title}
            final={stored.final}
            access={stored.access}
            play={stored.play}
            subjectId={subjectId}
            assignmentId={assignmentId}
          />
        </div>
      </>
    );
  }

  // Results already shown stay on screen when the server then closes the
  // connection (an ended game's state is removed).
  if (status === "gone" && !(final && state)) {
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
    if (noState) {
      return (
        <Centered>
          <p className="text-xl font-semibold">{t.cannotReachServer(lang)}</p>
          <Link
            href={quizUrl}
            className="rounded-2xl border-b-4 border-icon-color/25 bg-warning-color px-6 py-3 font-bold text-icon-color"
          >
            {t.backToQuiz(lang)}
          </Link>
        </Centered>
      );
    }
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
          onKick={askKick}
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
      if (q) scene = <HostWatch lang={lang} question={q} paused={paused} onDone={advance} />;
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
            onClip={onClip}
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
    case "play":
      scene = (
        <HostPlay
          lang={lang}
          end={state.settings.end}
          endPoints={state.settings.endPoints}
          clockLabel={playClock?.label ?? null}
          clockUrgent={playClock !== null && playClock.msLeft <= 60_000}
          scores={scores}
          items={items}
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
          play={statePlay}
          subjectId={subjectId}
          assignmentId={assignmentId}
          onSave={
            canSaveAtFinal(state, final, saveAsked) && connected
              ? () => void saveAtFinal()
              : undefined
          }
          saving={saving}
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
        onPause={() => void pauseOrResume("pause")}
        onSkip={skip}
        onResume={() => void pauseOrResume("resume")}
        onEnd={() => void endGame()}
        players={players}
        onKick={askKick}
        overlay={
          // Items exist only in a Play game at play: no banner over Classic scenes.
          showsBanners(state.phase) ? (
            <PrankBanner
              lang={lang}
              items={banners}
              onShow={() => sfx.play("prank")}
            />
          ) : undefined
        }
      >
        {scene}
      </HostStage>
      {kickTarget && (
        <KickConfirm
          lang={lang}
          name={kickTarget.name}
          onConfirm={() => void confirmKick()}
          onCancel={cancelKick}
        />
      )}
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
