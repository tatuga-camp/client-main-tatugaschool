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

function stubAudio() {
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  });
  const node = () => ({
    connect() {},
    start() {},
    stop() {},
    gain: param(),
    frequency: param(),
    Q: { value: 0 },
    type: "",
    buffer: null,
  });
  class FakeAC {
    state = "running";
    currentTime = 0;
    sampleRate = 8000;
    destination = {};
    createGain = node;
    createOscillator = node;
    createBiquadFilter = node;
    createBufferSource = node;
    createBuffer() {
      return { getChannelData: () => new Float32Array(8) };
    }
    resume() {
      return Promise.resolve();
    }
    close() {
      return Promise.resolve();
    }
  }
  const g = globalThis as unknown as Record<string, unknown>;
  g.window = { AudioContext: FakeAC };
  g.navigator = {};
  return () => {
    delete g.window;
    delete g.navigator;
  };
}

test("ticks leave the music running; phase-ending cues stop it", () => {
  const restore = stubAudio();
  try {
    const sfx = createLiveSfx();
    sfx.startMusic();
    assert.equal(sfx.isMusicPlaying(), true);
    sfx.play("tick");
    sfx.play("tickFast");
    sfx.play("choice");
    assert.equal(sfx.isMusicPlaying(), true);
    sfx.play("timeUp");
    assert.equal(sfx.isMusicPlaying(), false);
    sfx.close();
  } finally {
    restore();
  }
});
