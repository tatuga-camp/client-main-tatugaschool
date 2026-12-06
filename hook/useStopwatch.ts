import { useCallback, useSyncExternalStore } from "react";
import {
  StopwatchState,
  defaultStopwatch,
  parseStopwatch,
} from "../utils/stopwatch";

/**
 * Where the subject countdown timer is kept, one per subject.
 *
 * - The timer itself is in localStorage: it survives closing the timer
 *   window, moving between the subject's pages and reloading, and it is the
 *   same in every tab.
 * - Whether the window is open is in sessionStorage: it follows the teacher
 *   around this tab, and a new tab starts with it closed.
 *
 * A browser that blocks storage keeps both in memory for the page's life.
 */
const timerKey = (subjectId: string) => `stopwatch:${subjectId}`;
const openKey = (subjectId: string) => `stopwatch-open:${subjectId}`;

const memory = new Map<string, string>();
const listeners = new Set<() => void>();

type Area = "localStorage" | "sessionStorage";

function read(area: Area, key: string): string | null {
  try {
    return window[area].getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

function write(area: Area, key: string, value: string | null) {
  try {
    if (value === null) window[area].removeItem(key);
    else window[area].setItem(key, value);
  } catch {
    if (value === null) memory.delete(key);
    else memory.set(key, value);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed the timer.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

// useSyncExternalStore needs the same object back while nothing changed.
const DEFAULT_STATE = defaultStopwatch();
const parsed = new Map<string, { raw: string | null; state: StopwatchState }>();

export function readStopwatch(subjectId: string): StopwatchState {
  const key = timerKey(subjectId);
  const raw = read("localStorage", key);
  const cached = parsed.get(key);
  if (cached && cached.raw === raw) return cached.state;
  const state = parseStopwatch(raw) ?? DEFAULT_STATE;
  parsed.set(key, { raw, state });
  return state;
}

export function writeStopwatch(subjectId: string, state: StopwatchState) {
  write("localStorage", timerKey(subjectId), JSON.stringify(state));
}

export function isStopwatchOpen(subjectId: string): boolean {
  return read("sessionStorage", openKey(subjectId)) === "1";
}

export function setStopwatchOpen(subjectId: string, open: boolean) {
  if (isStopwatchOpen(subjectId) === open) return;
  write("sessionStorage", openKey(subjectId), open ? "1" : null);
}

const serverState = () => DEFAULT_STATE;
const serverOpen = () => false;

/** The subject's timer. Without a subject: the default, never stored. */
export function useStopwatchState(subjectId: string | null): StopwatchState {
  const getSnapshot = useCallback(
    () => (subjectId ? readStopwatch(subjectId) : DEFAULT_STATE),
    [subjectId],
  );
  return useSyncExternalStore(subscribe, getSnapshot, serverState);
}

/** Whether the subject's timer window is open in this tab. */
export function useStopwatchOpen(subjectId: string | null): boolean {
  const getSnapshot = useCallback(
    () => (subjectId ? isStopwatchOpen(subjectId) : false),
    [subjectId],
  );
  return useSyncExternalStore(subscribe, getSnapshot, serverOpen);
}
