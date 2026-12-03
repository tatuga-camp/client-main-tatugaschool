import { motion, useReducedMotion } from "framer-motion";
import React, { useEffect, useRef, useState } from "react";
import {
  RingMatch,
  markRingScrolled,
  newRingScrollMemory,
  ringScrollReason,
  startRingStep,
} from "../../demo/ringScroll";

type Props = {
  /** `data-guide` names to look for, best first; the first one on screen is ringed. */
  targets: string[];
  /**
   * The current step in a few words. Shown next to the ring, for a few
   * seconds, only while the phone's bar is covered (a full-screen popup such
   * as the attendance checker), when the visitor cannot read the step.
   */
  caption?: string;
};

type Box = { top: number; left: number; width: number; height: number };

const PAD = 6;
// How long the caption by the ring stays up.
const CAPTION_MS = 8000;
// warning-color (#FFCD1B) as rgb, for the pulse shadow.
const WARNING_RGB = "255, 205, 27";

function isGuideChrome(node: Element | null): boolean {
  return !!node?.closest("[data-demo-guide]");
}

/**
 * The element to ring, or null. It must be rendered, inside the viewport and
 * not covered: a popup over the page or the guide's own panel or bar hides it.
 */
function findVisible(
  names: string[],
): (RingMatch<HTMLElement> & { box: Box }) | null {
  for (const [index, name] of names.entries()) {
    const nodes = document.querySelectorAll<HTMLElement>(`[data-guide="${name}"]`);
    for (const element of Array.from(nodes)) {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) continue;
      const top = document.elementFromPoint(x, y);
      if (!top || !(element === top || element.contains(top))) continue;
      return {
        element,
        index,
        box: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
      };
    }
  }
  return null;
}

/** The first rendered (possibly off-screen or covered) element for these names. */
function findRendered(names: string[]): RingMatch<HTMLElement> | null {
  for (const [index, name] of names.entries()) {
    const nodes = document.querySelectorAll<HTMLElement>(`[data-guide="${name}"]`);
    for (const element of Array.from(nodes)) {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      // A bar kept in the page but hidden (the multi-select bar) is not it.
      if (getComputedStyle(element).visibility === "hidden") continue;
      return { element, index };
    }
  }
  return null;
}

/**
 * Whether the element sits in something fixed (a popup, a bar), and that
 * fixed piece's own up-and-down scrolling box around the element, if any.
 */
function fixedContext(element: HTMLElement): {
  fixed: boolean;
  scroller: HTMLElement | null;
} {
  let scroller: HTMLElement | null = null;
  for (let n: HTMLElement | null = element; n; n = n.parentElement) {
    const style = getComputedStyle(n);
    if (
      !scroller &&
      n !== element &&
      /(auto|scroll)/.test(style.overflowY) &&
      n.scrollHeight > n.clientHeight + 1
    ) {
      scroller = n;
    }
    if (style.position === "fixed") return { fixed: true, scroller };
  }
  return { fixed: false, scroller: null };
}

/** True when the element's centre lies outside a scrolling or clipping ancestor (a sideways list). */
function isClippedByAncestor(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  for (let n = element.parentElement; n && n !== document.body; n = n.parentElement) {
    const style = getComputedStyle(n);
    if (!/(auto|scroll|hidden|clip)/.test(`${style.overflowX} ${style.overflowY}`)) continue;
    const box = n.getBoundingClientRect();
    if (x < box.left || x > box.right || y < box.top || y > box.bottom) return true;
  }
  return false;
}

/** The fixed box (a popup, a bar) the node sits in, or null. */
function fixedAncestor(node: Element): HTMLElement | null {
  for (let n: Element | null = node; n; n = n.parentElement) {
    if (n instanceof HTMLElement && getComputedStyle(n).position === "fixed") return n;
  }
  return null;
}

/**
 * True when a popup of the app lies over the element: something fixed that
 * takes up most of the screen (not the subject footer or a bar). Scrolling
 * the page behind a popup helps nobody; the popup's own buttons come first.
 */
function isUnderPopup(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  const inView = (v: number, max: number) => Math.min(Math.max(v, 1), max - 1);
  // The element's own spot when it is on screen, else the nearest spot to it.
  const x = inView(rect.left + rect.width / 2, window.innerWidth);
  const y = inView(rect.top + rect.height / 2, window.innerHeight);
  const top = document.elementFromPoint(x, y);
  if (!top || element.contains(top) || isGuideChrome(top)) return false;
  const popup = fixedAncestor(top);
  if (!popup || popup.contains(element)) return false;
  const box = popup.getBoundingClientRect();
  return box.width >= window.innerWidth * 0.6 && box.height >= window.innerHeight * 0.6;
}

/** True while something of the app covers the phone's demo bar (a full-screen popup). */
function isBarCovered(): boolean {
  const bar = document.querySelector<HTMLElement>('[data-demo-guide="bar"]');
  if (!bar) return false;
  const rect = bar.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  const top = document.elementFromPoint(
    rect.left + rect.width / 2,
    rect.top + Math.min(rect.height / 2, 20),
  );
  return !!top && !isGuideChrome(top);
}

/** Room the phone's demo bar takes at the bottom (DemoGuide sets the variable). */
function barSpace(): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--demo-bar-space");
  return Number.parseFloat(value) || 0;
}

const sameBox = (a: Box | null, b: Box | null) =>
  a === b ||
  (!!a &&
    !!b &&
    a.top === b.top &&
    a.left === b.left &&
    a.width === b.width &&
    a.height === b.height);

/**
 * A pulsing warning-color ring drawn over the real button for the current
 * step. It follows the button on scroll, resize and page changes, never
 * takes pointer events, and draws nothing when the button is not on screen.
 */
function GuideRing({ targets, caption }: Props) {
  const reduceMotion = useReducedMotion();
  const [box, setBox] = useState<Box | null>(null);
  const [barCovered, setBarCovered] = useState(false);
  const key = targets.join("|");
  // What the guide has scrolled to or the visitor has seen: demo/ringScroll.ts.
  const scrollMemory = useRef(newRingScrollMemory<HTMLElement>());
  const memoryKey = useRef(key);
  const scrolledInPopup = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (memoryKey.current !== key) {
      memoryKey.current = key;
      startRingStep(scrollMemory.current);
    }
    if (targets.length === 0) {
      setBox(null);
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const found = findVisible(targets);
      const next = found?.box ?? null;
      setBox((previous) => (sameBox(previous, next) ? previous : next));
      setBarCovered(!!found && isBarCovered());
      // Bring an off-screen (or bar- or footer-covered) target into view,
      // also one clipped inside a sideways-scrolling list. The same when only
      // a later choice is on screen while a better one waits further down the
      // page (a phone's grading panel under its list). Once per element, and
      // never for one the visitor already had on screen: demo/ringScroll.ts.
      const match = findRendered(targets);
      const rendered = match?.element ?? null;
      const reason = ringScrollReason(found, match, scrollMemory.current);
      if (reason && rendered && !isGuideChrome(rendered)) {
        const rect = rendered.getBoundingClientRect();
        // 96px covers the subject footer; on phones the demo bar sits under it.
        const offscreen =
          rect.bottom > window.innerHeight - 96 - barSpace() || rect.top < 80;
        const clipped = isClippedByAncestor(rendered);
        const { fixed, scroller } = fixedContext(rendered);
        // A better choice inside a popup's own scrolling box (the Type list of
        // the create-classwork form on a phone, under the visible Publish
        // button) is scrolled to within that box. A missing one is handled by
        // the popup branch below.
        const scrollable = fixed
          ? reason === "better" && !!scroller
          : !isUnderPopup(rendered);
        if ((offscreen || clipped) && scrollable) {
          markRingScrolled(scrollMemory.current, reason, rendered);
          rendered.scrollIntoView({
            block: offscreen ? "center" : "nearest",
            inline: clipped ? "center" : "nearest",
            behavior: reduceMotion ? "auto" : "smooth",
          });
        }
      }
      // The page cannot scroll what is inside a fixed popup, but the popup's
      // own scrolling box can: a button under the fold of a phone's full-screen
      // popup. Once per popup element, so the visitor's own scrolling stays.
      if (!found) {
        if (rendered && !isGuideChrome(rendered) && scrolledInPopup.current !== rendered) {
          const { fixed, scroller } = fixedContext(rendered);
          if (fixed && scroller) {
            const rect = rendered.getBoundingClientRect();
            const view = scroller.getBoundingClientRect();
            const top = Math.max(view.top, 0);
            const bottom = Math.min(view.bottom, window.innerHeight - barSpace());
            if (rect.top < top || rect.bottom > bottom) {
              scrolledInPopup.current = rendered;
              scroller.scrollBy({
                top: rect.top + rect.height / 2 - (top + bottom) / 2,
                behavior: reduceMotion ? "auto" : "smooth",
              });
            }
          }
        }
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "style", "data-guide", "hidden"],
    });
    // Transitions (sliding sidebars, popups fading) move things without events.
    const timer = window.setInterval(schedule, 400);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
      window.clearInterval(timer);
    };
    // `key` stands for `targets`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reduceMotion]);

  // The caption lies over the popup it explains, so it shows for a while each
  // time the popup covers the bar or the step changes, then gets out of the way.
  const [captionOpen, setCaptionOpen] = useState(false);
  useEffect(() => {
    if (!caption || !barCovered) {
      setCaptionOpen(false);
      return;
    }
    setCaptionOpen(true);
    const timer = window.setTimeout(() => setCaptionOpen(false), CAPTION_MS);
    return () => window.clearTimeout(timer);
  }, [caption, barCovered]);

  if (!box) return null;
  // Above the ring when there is room for two lines, else under it.
  const captionAbove = box.top - PAD > 72;
  return (
    <>
      {caption && barCovered && captionOpen && (
        <div
          data-demo-guide="caption"
          className="pointer-events-none fixed inset-x-2 z-[55] flex justify-center font-Anuphan"
          style={
            captionAbove
              ? { bottom: window.innerHeight - (box.top - PAD) + 10 }
              : { top: box.top + box.height + PAD + 10 }
          }
        >
          <span className="max-w-xs rounded-xl border-2 border-black bg-warning-color px-3 py-1.5 text-center text-sm font-bold leading-snug text-icon-color shadow-[0_8px_24px_rgba(56,55,103,0.25)]">
            {caption}
          </span>
        </div>
      )}
      <motion.div
        aria-hidden
        data-demo-guide="ring"
        className="pointer-events-none fixed z-[55] rounded-2xl border-[3px] border-warning-color"
        style={{
          top: box.top - PAD,
          left: box.left - PAD,
          width: box.width + PAD * 2,
          height: box.height + PAD * 2,
        }}
        initial={false}
        animate={
          reduceMotion
            ? { boxShadow: `0 0 0 4px rgba(${WARNING_RGB}, 0.35)` }
            : {
                boxShadow: [
                  `0 0 0 0 rgba(${WARNING_RGB}, 0.75)`,
                  `0 0 0 12px rgba(${WARNING_RGB}, 0)`,
                ],
              }
        }
        transition={
          reduceMotion ? { duration: 0 } : { duration: 1.4, repeat: Infinity, ease: "easeOut" }
        }
      />
    </>
  );
}

export default GuideRing;
