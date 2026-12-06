import React, { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/router";
import StopWatch from "./StopWatch";
import { useSound } from "../../hook";
import {
  readStopwatch,
  setStopwatchOpen,
  useStopwatchOpen,
  useStopwatchState,
  writeStopwatch,
} from "../../hook/useStopwatch";
import { StopwatchState, settleStopwatch } from "../../utils/stopwatch";

/**
 * Keeps the subject countdown timer going on every /subject/:id page.
 *
 * It sits in the app shell, above the pages, so moving between a subject's
 * pages neither hides the timer window nor stops the countdown. It also
 * watches a running timer while the window is closed: when time is up it
 * rings and opens the window again.
 */
function StopWatchHost() {
  const router = useRouter();
  const queryId = router.query.subjectId;
  const subjectId =
    router.pathname.startsWith("/subject/[subjectId]") &&
    typeof queryId === "string"
      ? queryId
      : null;

  const state = useStopwatchState(subjectId);
  const open = useStopwatchOpen(subjectId);
  const ringing = useSound("/sounds/ringing.mp3");
  const ringingRef = useRef(ringing);
  ringingRef.current = ringing;

  const stopRinging = useCallback(() => {
    const audio = ringingRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
  }, []);

  // The end time this page has watched counting down. A timer that ran out
  // while nobody was on the subject (found already over on arrival) ends
  // quietly: ringing for it minutes or days later would only startle.
  const watchedEndAt = useRef<number | null>(null);

  const isRunning = state.status === "running";
  useEffect(() => {
    if (!subjectId || !isRunning) return;
    const check = () => {
      const current = readStopwatch(subjectId);
      if (current.status !== "running" || current.endAt === null) return;
      const now = Date.now();
      if (now < current.endAt) {
        watchedEndAt.current = current.endAt;
        return;
      }
      const watched = watchedEndAt.current === current.endAt;
      watchedEndAt.current = null;
      writeStopwatch(subjectId, settleStopwatch(current, now));
      if (!watched) return;
      setStopwatchOpen(subjectId, true);
      // A browser may refuse sound on a page the teacher has not touched.
      ringingRef.current?.play().catch(() => {});
    };
    check();
    const id = window.setInterval(check, 200);
    return () => window.clearInterval(id);
  }, [subjectId, isRunning]);

  // Leaving the subject silences its timer.
  useEffect(() => stopRinging, [subjectId, stopRinging]);

  const handleChange = useCallback(
    (next: StopwatchState) => {
      if (!subjectId) return;
      stopRinging();
      writeStopwatch(subjectId, next);
    },
    [subjectId, stopRinging],
  );

  const handleClose = useCallback(() => {
    if (!subjectId) return;
    stopRinging();
    setStopwatchOpen(subjectId, false);
  }, [subjectId, stopRinging]);

  if (!subjectId || !open) return null;
  return (
    <StopWatch state={state} onChange={handleChange} onClose={handleClose} />
  );
}

export default StopWatchHost;
