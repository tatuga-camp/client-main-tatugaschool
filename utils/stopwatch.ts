/**
 * The subject countdown timer, as plain data.
 *
 * A running timer is stored as the moment it ends (`endAt`), not as a number
 * that is counted down, so it stays right while nothing is rendering it: the
 * timer window closed, another page of the subject open, or the tab reloaded.
 */
export type StopwatchState = {
  /** What the teacher set. Reset goes back to this. */
  durationMs: number;
  status: "idle" | "running" | "paused" | "done";
  /** Epoch ms the countdown ends at. Set only while running. */
  endAt: number | null;
  /** Time left while not running. */
  remainingMs: number;
};

export const DEFAULT_STOPWATCH_DURATION_MS = 10_000;
/** The inputs allow up to 120 minutes and 59 seconds. */
export const MAX_STOPWATCH_DURATION_MS = (120 * 60 + 59) * 1000;

export function defaultStopwatch(): StopwatchState {
  return {
    durationMs: DEFAULT_STOPWATCH_DURATION_MS,
    status: "idle",
    endAt: null,
    remainingMs: DEFAULT_STOPWATCH_DURATION_MS,
  };
}

const clampDuration = (ms: number) =>
  Math.min(Math.max(0, Math.round(ms)), MAX_STOPWATCH_DURATION_MS);

export function stopwatchRemaining(state: StopwatchState, now: number): number {
  if (state.status === "running" && state.endAt !== null) {
    return Math.max(0, state.endAt - now);
  }
  return state.remainingMs;
}

export function isStopwatchRunning(state: StopwatchState): boolean {
  return state.status === "running";
}

/** Start, or carry on after a pause. A finished timer starts over. */
export function startStopwatch(
  state: StopwatchState,
  now: number,
): StopwatchState {
  if (state.status === "running") return state;
  const from =
    state.status === "done" || state.remainingMs <= 0
      ? state.durationMs
      : state.remainingMs;
  if (from <= 0) return state;
  return { ...state, status: "running", endAt: now + from, remainingMs: from };
}

export function pauseStopwatch(
  state: StopwatchState,
  now: number,
): StopwatchState {
  if (state.status !== "running") return state;
  return {
    ...state,
    status: "paused",
    endAt: null,
    remainingMs: stopwatchRemaining(state, now),
  };
}

export function resetStopwatch(state: StopwatchState): StopwatchState {
  return {
    ...state,
    status: "idle",
    endAt: null,
    remainingMs: state.durationMs,
  };
}

/**
 * Add time to what is left. A running timer keeps running; the new total is
 * also what Reset goes back to.
 */
export function addStopwatchTime(
  state: StopwatchState,
  amountMs: number,
  now: number,
): StopwatchState {
  const total = clampDuration(stopwatchRemaining(state, now) + amountMs);
  if (state.status === "running") {
    return { ...state, durationMs: total, endAt: now + total, remainingMs: total };
  }
  return { durationMs: total, status: "idle", endAt: null, remainingMs: total };
}

/** The teacher typed a new time: the timer stops and shows it. */
export function setStopwatchDuration(durationMs: number): StopwatchState {
  const total = clampDuration(durationMs);
  return { durationMs: total, status: "idle", endAt: null, remainingMs: total };
}

/** A running timer whose end has passed becomes done; others are untouched. */
export function settleStopwatch(
  state: StopwatchState,
  now: number,
): StopwatchState {
  if (state.status !== "running" || state.endAt === null) return state;
  if (now < state.endAt) return state;
  return { ...state, status: "done", endAt: null, remainingMs: 0 };
}

/** Whole seconds to show: 10.0 s reads 10, and 0 only when time is up. */
export function stopwatchDisplay(remainingMs: number): {
  minutes: number;
  seconds: number;
  label: string;
} {
  const totalSeconds = Math.ceil(Math.max(0, remainingMs) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return { minutes, seconds, label: `${pad(minutes)}:${pad(seconds)}` };
}

/** Read a stored timer; anything malformed gives null. */
export function parseStopwatch(raw: string | null): StopwatchState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<StopwatchState> | null;
    if (!value || typeof value !== "object") return null;
    const { durationMs, status, endAt, remainingMs } = value;
    const isTime = (n: unknown): n is number =>
      typeof n === "number" && Number.isFinite(n) && n >= 0;
    if (!isTime(durationMs) || !isTime(remainingMs)) return null;
    if (
      status !== "idle" &&
      status !== "running" &&
      status !== "paused" &&
      status !== "done"
    ) {
      return null;
    }
    if (status === "running") {
      if (!isTime(endAt)) return null;
      return { durationMs, status, endAt, remainingMs };
    }
    return { durationMs, status, endAt: null, remainingMs };
  } catch {
    return null;
  }
}
