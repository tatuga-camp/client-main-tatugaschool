// When the guide's ring (components/demo/GuideRing.tsx) may scroll the page
// to its target by itself. Pure, so it can be tested without a browser.
//
// Within a step the guide scrolls once per element, not once per target name:
// - an element the visitor has had on screen during the step is left alone,
//   so their own scrolling away from it is never undone;
// - an element the guide already scrolled to is left alone too;
// - a new element under the same name (a list shown again after a tab
//   switch starts back at its first item) is scrolled to again.
// A new step starts over (startRingStep): its target is brought into view
// once even if an earlier step had already shown it.

/** A candidate element and the place of its name in the step's target list (0 = best). */
export type RingMatch<E> = { element: E; index: number };

export type RingScrollMemory<E> = {
  /** The element last scrolled to, or last seen on screen, as this step's target. */
  handled: E | null;
  /** The better choice last scrolled to while a later one was on screen. */
  better: E | null;
};

/**
 * Call when the step or its list of targets changes. The better-choice
 * memory stays: a grading panel comes and goes under one button across steps.
 */
export function startRingStep<E>(memory: RingScrollMemory<E>): void {
  memory.handled = null;
}

export const newRingScrollMemory = <E>(): RingScrollMemory<E> => ({
  handled: null,
  better: null,
});

/**
 * - "missing": nothing is on screen; the rendered element may be scrolled to.
 * - "better": a later choice is on screen while a better one waits elsewhere
 *   on the page; the better one may be scrolled to.
 * - null: leave the page where it is.
 *
 * `found` is the element the ring is on (on screen and not covered),
 * `rendered` the first element laid out anywhere on the page. Having the
 * target on screen is remembered here; the caller calls `markRingScrolled`
 * when it really scrolls.
 */
export function ringScrollReason<E>(
  found: RingMatch<E> | null,
  rendered: RingMatch<E> | null,
  memory: RingScrollMemory<E>,
): "missing" | "better" | null {
  if (!rendered) return null;
  if (found) {
    if (rendered.index < found.index) {
      return memory.better === rendered.element ? null : "better";
    }
    // The best choice on the page is on screen: the visitor has seen it.
    memory.handled = rendered.element;
    return null;
  }
  return memory.handled === rendered.element ? null : "missing";
}

export function markRingScrolled<E>(
  memory: RingScrollMemory<E>,
  reason: "missing" | "better",
  element: E,
): void {
  if (reason === "better") memory.better = element;
  else memory.handled = element;
}
