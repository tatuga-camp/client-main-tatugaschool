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

/** Items exist only while a Play game is at play: the banner is mounted only then. */
export function showsBanners(phase: LivePhase): boolean {
  return phase === "play";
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
 * `list` with the `incoming` events it does not hold yet (same id), in the
 * order they happened (`at`; a tie keeps the order they came in), newest
 * last, at most `max`.
 */
export function addItems(
  list: LiveItemEvent[],
  incoming: LiveItemEvent[],
  max: number,
): LiveItemEvent[] {
  const ids = new Set(list.map((e) => e.id));
  const fresh = incoming.filter((e) => {
    if (ids.has(e.id)) return false;
    ids.add(e.id);
    return true;
  });
  if (fresh.length === 0) return list;
  return [...list, ...fresh]
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.at - b.e.at || a.i - b.i)
    .map(({ e }) => e)
    .slice(-max);
}
