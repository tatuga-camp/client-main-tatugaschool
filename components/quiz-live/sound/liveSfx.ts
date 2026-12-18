/**
 * Synthesized Quiz Live sounds (Web Audio, no files). Notes and envelopes
 * come from the `sfx` object in live-quiz-motion.html. The music is an
 * eight-note loop scheduled on AudioContext time, so it never drifts.
 */
export type LiveSound =
  | "join"
  | "whoosh"
  | "beep"
  | "go"
  | "choice"
  | "tick"
  | "tickFast"
  | "tap"
  | "timeUp"
  | "right"
  | "wrong"
  | "swish"
  | "fanfare"
  | "prank";

/** tickFast for the last 3 seconds, tick above, null at 0. */
export function ticksFor(remainingSec: number): "tick" | "tickFast" | null {
  if (remainingSec <= 0) return null;
  return remainingSec <= 3 ? "tickFast" : "tick";
}

const MUSIC_NOTES = [262, 330, 392, 330, 294, 349, 440, 349];
const MUSIC_STEP = 0.26; // seconds per note
const MUSIC_GAIN = 0.12;
const LOOKAHEAD = 0.6; // seconds scheduled ahead

const MUSIC_ENDERS = new Set<LiveSound>([
  "whoosh",
  "timeUp",
  "right",
  "wrong",
  "fanfare",
]);

export function createLiveSfx() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  // Music notes go through their own node, made per startMusic: stopMusic
  // disconnects it, so the notes already scheduled ahead (LOOKAHEAD) are
  // silenced at once instead of playing over the next cue.
  let musicBus: GainNode | null = null;
  let enabled = true;
  let musicOn = false;
  let musicTimer: ReturnType<typeof setTimeout> | null = null;
  let nextNoteAt = 0;
  let noteIndex = 0;

  const ensure = () => {
    if (typeof window === "undefined") return null;
    if (!ctx) {
      // iOS mutes Web Audio with the ringer switch unless the session is
      // "playback" (Safari 16.4+).
      const nav = navigator as Navigator & {
        audioSession?: { type: string };
      };
      if (nav.audioSession) {
        try {
          nav.audioSession.type = "playback";
        } catch {
          // ignore
        }
      }
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch {
        return null;
      }
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  };

  const tone = (
    c: AudioContext,
    freq: number,
    dur = 0.15,
    type: OscillatorType = "sine",
    vol = 0.5,
    when = 0,
    slideTo: number | null = null,
    at?: number,
    out: AudioNode | null = master,
  ) => {
    if (!out) return;
    const t = at ?? c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  };

  const noise = (
    c: AudioContext,
    dur = 0.25,
    vol = 0.25,
    from = 400,
    to = 3000,
  ) => {
    if (!master) return;
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource();
    s.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.2;
    const t = c.currentTime;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(master);
    s.start();
  };

  const stopMusic = () => {
    musicOn = false;
    if (musicBus) {
      try {
        musicBus.disconnect();
      } catch {
        // already disconnected
      }
      musicBus = null;
    }
    if (musicTimer !== null) {
      clearTimeout(musicTimer);
      musicTimer = null;
    }
  };

  const pump = () => {
    musicTimer = null;
    if (!musicOn || !ctx || !musicBus) return;
    // A throttled tab can hold the timer back while audio time runs on;
    // skip the missed notes rather than start them all at once.
    nextNoteAt = Math.max(nextNoteAt, ctx.currentTime + 0.05);
    while (nextNoteAt < ctx.currentTime + LOOKAHEAD) {
      const f = MUSIC_NOTES[noteIndex % 8];
      tone(ctx, f, 0.22, "sine", MUSIC_GAIN, 0, null, nextNoteAt, musicBus);
      if (noteIndex % 4 === 0) {
        tone(ctx, f / 2, 0.4, "triangle", 0.1, 0, null, nextNoteAt, musicBus);
      }
      noteIndex++;
      nextNoteAt += MUSIC_STEP;
    }
    musicTimer = setTimeout(pump, 200);
  };

  const startMusic = () => {
    stopMusic();
    if (!enabled) return;
    const c = ensure();
    if (!c || !master) return;
    musicBus = c.createGain();
    musicBus.connect(master);
    musicOn = true;
    noteIndex = 0;
    nextNoteAt = c.currentTime + 0.05;
    pump();
  };

  const play = (s: LiveSound, step = 0) => {
    if (!enabled) return;
    const c = ensure();
    if (!c) return;
    // Ticks run together with the music; only phase-ending cues cut it.
    if (MUSIC_ENDERS.has(s)) stopMusic();
    switch (s) {
      case "join":
        tone(c, 520 + step * 60, 0.12, "sine", 0.5, 0, 900 + step * 60);
        break;
      case "whoosh":
        noise(c, 0.35, 0.3, 300, 3500);
        break;
      case "beep":
        tone(c, 660, 0.14, "square", 0.25);
        break;
      case "go":
        tone(c, 990, 0.3, "square", 0.25);
        tone(c, 1320, 0.3, "sine", 0.3, 0.05);
        break;
      case "choice":
        tone(c, [523, 659, 784, 1047][Math.abs(step) % 4], 0.14, "triangle", 0.5);
        break;
      case "tick":
        tone(c, 1100, 0.04, "square", 0.18);
        break;
      case "tickFast":
        tone(c, 1500, 0.04, "square", 0.18);
        break;
      case "tap":
        tone(c, 300, 0.07, "sine", 0.6, 0, 160);
        break;
      case "timeUp":
        tone(c, 784, 0.18, "square", 0.25);
        tone(c, 523, 0.35, "square", 0.25, 0.18);
        break;
      case "right":
        [523, 659, 784, 1047].forEach((f, i) =>
          tone(c, f, 0.5, "triangle", 0.35, i * 0.07),
        );
        break;
      case "wrong":
        tone(c, 220, 0.45, "sine", 0.5, 0, 150);
        break;
      case "swish":
        noise(c, 0.18, 0.18, 1200, 4000);
        break;
      case "fanfare":
        [523, 523, 784, 1047].forEach((f, i) =>
          tone(c, f, i === 3 ? 0.6 : 0.14, "triangle", 0.4, [0, 0.14, 0.28, 0.42][i]),
        );
        break;
      case "prank":
        // A short comic slide down and a bounce back up; the music keeps going.
        tone(c, 740, 0.16, "square", 0.22, 0, 300);
        tone(c, 330, 0.18, "triangle", 0.3, 0.16, 520);
        break;
    }
  };

  return {
    /** Call from a click/key handler so browsers allow audio. */
    unlock: () => void ensure(),
    play,
    startMusic,
    stopMusic,
    isMusicPlaying: () => musicOn,
    setEnabled: (on: boolean) => {
      enabled = on;
      if (!on) stopMusic();
    },
    close: () => {
      stopMusic();
      ctx?.close().catch(() => {});
      ctx = null;
      master = null;
    },
  };
}
