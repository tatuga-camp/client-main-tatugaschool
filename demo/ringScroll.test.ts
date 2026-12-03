import { test } from "node:test";
import assert from "node:assert/strict";
import {
  markRingScrolled,
  newRingScrollMemory,
  ringScrollReason,
  startRingStep,
} from "./ringScroll";

const at = (element: string, index = 0) => ({ element, index });

test("ringScrollReason: nothing rendered, nothing to scroll to", () => {
  const memory = newRingScrollMemory<string>();
  assert.equal(ringScrollReason(null, null, memory), null);
});

test("ringScrollReason: an off-screen target is scrolled to once per element", () => {
  const memory = newRingScrollMemory<string>();
  assert.equal(ringScrollReason(null, at("button-1"), memory), "missing");
  // Until the caller really scrolls, it stays wanted (a popup may be over it).
  assert.equal(ringScrollReason(null, at("button-1"), memory), "missing");
  markRingScrolled(memory, "missing", "button-1");
  assert.equal(ringScrollReason(null, at("button-1"), memory), null);
});

test("ringScrollReason: the same name on a new element is scrolled to again", () => {
  // A sideways list shown again after a tab switch: new nodes, back at the left.
  const memory = newRingScrollMemory<string>();
  assert.equal(ringScrollReason(null, at("list-1-button"), memory), "missing");
  markRingScrolled(memory, "missing", "list-1-button");
  assert.equal(ringScrollReason(at("list-1-button"), at("list-1-button"), memory), null);
  // The tab is left: nothing rendered. Then it is shown again.
  assert.equal(ringScrollReason(null, null, memory), null);
  assert.equal(ringScrollReason(null, at("list-2-button"), memory), "missing");
});

test("ringScrollReason: a target the visitor had on screen is not scrolled back to", () => {
  const memory = newRingScrollMemory<string>();
  // On screen when the step began: never scrolled to by the guide.
  assert.equal(ringScrollReason(at("card-1"), at("card-1"), memory), null);
  // The visitor scrolls it away.
  assert.equal(ringScrollReason(null, at("card-1"), memory), null);
});

test("startRingStep: a new step brings its target into view once more", () => {
  const memory = newRingScrollMemory<string>();
  // Step 3 had the button on screen; the visitor then scrolled far down.
  assert.equal(ringScrollReason(at("select"), at("select"), memory), null);
  assert.equal(ringScrollReason(null, at("select"), memory), null);
  // Step 4 falls back to the same button: scrolled to, once.
  startRingStep(memory);
  assert.equal(ringScrollReason(null, at("select", 1), memory), "missing");
  markRingScrolled(memory, "missing", "select");
  assert.equal(ringScrollReason(null, at("select", 1), memory), null);
});

test("startRingStep: keeps the better-choice memory", () => {
  const memory = newRingScrollMemory<string>();
  markRingScrolled(memory, "better", "review-1");
  startRingStep(memory);
  assert.equal(ringScrollReason(at("view-work", 1), at("review-1", 0), memory), null);
});

test("ringScrollReason: another card of the same name on screen counts as seen", () => {
  const memory = newRingScrollMemory<string>();
  // The first card is off-screen, a later one carries the ring.
  assert.equal(ringScrollReason(at("card-5"), at("card-1"), memory), null);
  assert.equal(ringScrollReason(null, at("card-1"), memory), null);
});

test("ringScrollReason: a better choice elsewhere on the page, once per element", () => {
  const memory = newRingScrollMemory<string>();
  const found = at("view-work", 1);
  assert.equal(ringScrollReason(found, at("review-1", 0), memory), "better");
  markRingScrolled(memory, "better", "review-1");
  assert.equal(ringScrollReason(found, at("review-1", 0), memory), null);
  // The panel is closed and opened again: a new element.
  assert.equal(ringScrollReason(found, at("review-2", 0), memory), "better");
  // The better-choice memory does not count as "seen on screen".
  assert.equal(memory.handled, null);
});
