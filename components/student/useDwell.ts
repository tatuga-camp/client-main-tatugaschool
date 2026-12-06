import React, { useEffect, useRef } from "react";

/** How long the pointer must rest on a card before its mascot plays. */
export const DWELL_MS = 1000;

type DwellHandlers = {
  onPointerEnter: (event: React.PointerEvent) => void;
  onPointerDown: (event: React.PointerEvent) => void;
  onPointerUp: () => void;
  onPointerLeave: () => void;
  onPointerCancel: () => void;
  onContextMenu: (event: React.MouseEvent) => void;
};

/**
 * Calls `onDwell` once the pointer has rested on the element for DWELL_MS:
 * a mouse hovering, or a finger or pen held down (touch screens have no
 * hover). Leaving, lifting or scrolling sooner cancels it, and so does a
 * mouse click, which already means something else.
 *
 * `consumeClick()` is true for the click that ends a finger hold, so the
 * caller can ignore it: the hold was for the mascot, not a tap.
 */
export function useDwell(
  onDwell: () => void,
  enabled: boolean,
): { handlers: DwellHandlers; consumeClick: () => boolean } {
  const timer = useRef<number | null>(null);
  const held = useRef(false);
  const onDwellRef = useRef(onDwell);
  onDwellRef.current = onDwell;

  const cancel = () => {
    if (timer.current === null) return;
    window.clearTimeout(timer.current);
    timer.current = null;
  };

  const start = (isHold: boolean) => {
    cancel();
    timer.current = window.setTimeout(() => {
      timer.current = null;
      held.current = isHold;
      onDwellRef.current();
    }, DWELL_MS);
  };

  useEffect(() => cancel, []);
  useEffect(() => {
    if (!enabled) cancel();
  }, [enabled]);

  return {
    handlers: {
      onPointerEnter: (event) => {
        if (enabled && event.pointerType === "mouse") start(false);
      },
      onPointerDown: (event) => {
        held.current = false;
        if (event.pointerType === "mouse") cancel();
        else if (enabled) start(true);
      },
      onPointerUp: cancel,
      onPointerLeave: cancel,
      // The browser took the touch over, e.g. to scroll the page.
      onPointerCancel: cancel,
      // A finger held this long would otherwise open the long-press menu.
      onContextMenu: (event) => {
        if (held.current || timer.current !== null) event.preventDefault();
      },
    },
    consumeClick: () => {
      const wasHeld = held.current;
      held.current = false;
      return wasHeld;
    },
  };
}
