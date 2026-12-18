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
    disconnect() {},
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
  const sfx = createLiveSfx();
  try {
    sfx.startMusic();
    assert.equal(sfx.isMusicPlaying(), true);
    sfx.play("tick");
    sfx.play("tickFast");
    sfx.play("choice");
    assert.equal(sfx.isMusicPlaying(), true);
    sfx.play("timeUp");
    assert.equal(sfx.isMusicPlaying(), false);
  } finally {
    sfx.close();
    restore();
  }
});

function countingAudio() {
  const stats = { osc: 0, now: 0, ctxs: 0, disconnects: 0 };
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  });
  const node = () => ({
    connect() {},
    disconnect() {
      stats.disconnects++;
    },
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
    sampleRate = 8000;
    destination = {};
    constructor() {
      stats.ctxs++;
    }
    get currentTime() {
      return stats.now;
    }
    createGain = node;
    createOscillator = () => {
      stats.osc++;
      return node();
    };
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
  return {
    stats,
    restore() {
      delete g.window;
      delete g.navigator;
    },
  };
}

test("disabled: nothing plays and the music does not start; muting stops it", () => {
  const a = countingAudio();
  const sfx = createLiveSfx();
  try {
    sfx.setEnabled(false);
    sfx.play("right");
    sfx.startMusic();
    assert.equal(a.stats.osc, 0);
    assert.equal(sfx.isMusicPlaying(), false);
    sfx.setEnabled(true);
    sfx.startMusic();
    assert.equal(sfx.isMusicPlaying(), true);
    sfx.setEnabled(false);
    assert.equal(sfx.isMusicPlaying(), false);
  } finally {
    sfx.close();
    a.restore();
  }
});

test("music is scheduled ahead on audio time (about 0.6s of notes at once)", () => {
  const a = countingAudio();
  const sfx = createLiveSfx();
  try {
    sfx.startMusic();
    // notes at 0.05, 0.31, 0.57 (+ a bass note on the first)
    assert.equal(a.stats.osc, 4);
  } finally {
    sfx.close();
    a.restore();
  }
});

test("a late pump (throttled tab) resyncs instead of bursting missed notes", async () => {
  const a = countingAudio();
  const sfx = createLiveSfx();
  try {
    sfx.startMusic();
    assert.equal(a.stats.osc, 4);
    a.stats.now = 60; // a minute passed with the pump timer held back
    await new Promise((r) => setTimeout(r, 260));
    // From 60.05 to 60.6 only notes 60.05, 60.31, 60.57 fit, plus at most
    // one bass note: far from the ~288 a catch-up would schedule.
    const added = a.stats.osc - 4;
    assert.ok(added >= 3 && added <= 4, `scheduled ${added} oscillators`);
  } finally {
    sfx.close();
    a.restore();
  }
});

test("stopMusic then startMusic restarts cleanly; close stops music", () => {
  const a = countingAudio();
  const sfx = createLiveSfx();
  try {
    sfx.startMusic();
    sfx.stopMusic();
    assert.equal(sfx.isMusicPlaying(), false);
    sfx.startMusic();
    assert.equal(sfx.isMusicPlaying(), true);
    sfx.close();
    assert.equal(sfx.isMusicPlaying(), false);
  } finally {
    sfx.close();
    a.restore();
  }
});

test("every LiveSound plays without throwing, including odd steps", () => {
  const a = countingAudio();
  const sfx = createLiveSfx();
  try {
    const all = ["join","whoosh","beep","go","choice","tick","tickFast","tap","timeUp","right","wrong","swish","fanfare"] as const;
    for (const s of all) {
      for (const step of [0, 1, 7, -3, 99]) assert.doesNotThrow(() => sfx.play(s, step));
    }
  } finally {
    sfx.close();
    a.restore();
  }
});

test("ticksFor handles fractions and negatives", () => {
  assert.equal(ticksFor(3.5), "tick");
  assert.equal(ticksFor(0.4), "tickFast");
  assert.equal(ticksFor(-1), null);
});

test("stopMusic silences the notes already scheduled ahead", () => {
  const a = countingAudio();
  const sfx = createLiveSfx();
  try {
    sfx.startMusic();
    assert.equal(a.stats.disconnects, 0);
    sfx.stopMusic();
    // The music's own node is cut off, taking the ~0.6 s of queued notes with it.
    assert.equal(a.stats.disconnects, 1);
    sfx.play("timeUp");
    // Cues still play after the music stopped.
    assert.ok(a.stats.osc > 4);
    sfx.stopMusic();
    assert.equal(a.stats.disconnects, 1);
  } finally {
    sfx.close();
    a.restore();
  }
});

test("the prank sound plays, and leaves the music running", () => {
  const restore = stubAudio();
  const sfx = createLiveSfx();
  try {
    assert.doesNotThrow(() => sfx.play("prank"));
    sfx.startMusic();
    sfx.play("prank");
    assert.equal(sfx.isMusicPlaying(), true);
  } finally {
    sfx.close();
    restore();
  }
});
