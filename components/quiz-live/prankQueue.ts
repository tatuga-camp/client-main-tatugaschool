import type { LiveItemEvent, LivePhase } from "../../interfaces/LiveQuiz";

/** Everything in the queue that came after `id` (all of it when `id` is null or gone). */
export function afterId(queue: LiveItemEvent[], id: string | null): LiveItemEvent[] {
  if (id === null) return queue;
  const at = queue.findIndex((e) => e.id === id);
  return at < 0 ? queue : queue.slice(at + 1);
}

/** The banner to show after the one with `shownId`, or null when none waits. */
export function nextBanner(
  queue: LiveItemEvent[],
  shownId: string | null,
): LiveItemEvent | null {
  return afterId(queue, shownId)[0] ?? null;
}

/** How long one banner stays: 3 s, 1.5 s when more than 3 wait behind it. */
export function bannerMs(waiting: number): number {
  return waiting > 3 ? 1500 : 3000;
}

/** The last `n` item events, newest first (the "latest pranks" list in Play). */
export function latestPranks(items: LiveItemEvent[], n = 5): LiveItemEvent[] {
  return items.slice(-n).reverse();
}

/**
 * Banners still waiting are dropped when a question opens (and at the end).
 * Play has no questions on the teacher's screen, so they all show there.
 */
export function dropsOn(phase: LivePhase): boolean {
  return (
    phase === "watch" ||
    phase === "open" ||
    phase === "closed" ||
    phase === "final" ||
    phase === "ended"
  );
}
