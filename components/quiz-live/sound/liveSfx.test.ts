import test from "node:test";
import assert from "node:assert/strict";
import { createLiveSfx, ticksFor } from "./liveSfx";

test("ticksFor: slow above 3 seconds, fast for the last 3, none at 0", () => {
  assert.equal(ticksFor(8), "tick");
  assert.equal(ticksFor(4), "tick");
  assert.equal(ticksFor(3), "tickFast");
  assert.equal(ticksFor(1), "tickFast");
  assert.equal(ticksFor(0), null);
});

test("play before unlock does not throw without AudioContext", () => {
  const sfx = createLiveSfx();
  assert.doesNotThrow(() => sfx.play("right"));
  assert.doesNotThrow(() => sfx.startMusic());
  assert.doesNotThrow(() => sfx.stopMusic());
  assert.doesNotThrow(() => sfx.setEnabled(false));
  assert.doesNotThrow(() => sfx.close());
});
