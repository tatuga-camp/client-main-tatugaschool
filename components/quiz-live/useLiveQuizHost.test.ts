// useLiveQuizHost under a tiny hook runtime: no browser DOM and no server.
// "react" and "socket.io-client" are swapped for fakes while the hook module
// loads (tsx runs this file as CommonJS, so Module._load can be patched).
import { afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import Module from "node:module";
import type { LiveState } from "../../interfaces/LiveQuiz";

// ---------------------------------------------------------------- fake React

type EffectSlot = { deps?: unknown[]; cleanup?: void | (() => void) };
let slots: unknown[] = [];
let cursor = 0;
let queuedEffects: { index: number; run: () => void | (() => void) }[] = [];
let rerender: (() => void) | null = null;
let rendering = false;
let dirty = false;

function depsChanged(a?: unknown[], b?: unknown[]) {
  if (!a || !b) return true;
  return a.length !== b.length || a.some((v, i) => !Object.is(v, b[i]));
}

const fakeReact = {
  useState<T>(init: T | (() => T)) {
    const i = cursor++;
    if (!(i in slots)) {
      slots[i] = {
        value: typeof init === "function" ? (init as () => T)() : init,
      };
    }
    const slot = slots[i] as { value: T };
    const set = (next: T | ((p: T) => T)) => {
      const value =
        typeof next === "function" ? (next as (p: T) => T)(slot.value) : next;
      if (Object.is(value, slot.value)) return;
      slot.value = value;
      if (rendering) dirty = true;
      else rerender?.();
    };
    return [slot.value, set] as const;
  },
  useRef<T>(init: T) {
    const i = cursor++;
    if (!(i in slots)) slots[i] = { current: init };
    return slots[i] as { current: T };
  },
  useCallback<T>(fn: T, deps: unknown[]) {
    const i = cursor++;
    const prev = slots[i] as { fn: T; deps: unknown[] } | undefined;
    if (prev && !depsChanged(prev.deps, deps)) return prev.fn;
    slots[i] = { fn, deps };
    return fn;
  },
  useEffect(run: () => void | (() => void), deps?: unknown[]) {
    const i = cursor++;
    const prev = slots[i] as EffectSlot | undefined;
    if (prev && !depsChanged(prev.deps, deps)) return;
    slots[i] = { deps, cleanup: prev?.cleanup };
    queuedEffects.push({ index: i, run });
  },
};

function renderHook<T>(hook: () => T) {
  const box = { current: undefined as unknown as T };
  const render = () => {
    do {
      dirty = false;
      rendering = true;
      cursor = 0;
      box.current = hook();
      const effects = queuedEffects;
      queuedEffects = [];
      for (const { index, run } of effects) {
        const slot = slots[index] as EffectSlot;
        if (typeof slot.cleanup === "function") slot.cleanup();
        slot.cleanup = run();
      }
      rendering = false;
    } while (dirty);
  };
  rerender = render;
  render();
  return {
    result: box,
    unmount() {
      for (const slot of slots) {
        const s = slot as EffectSlot | undefined;
        if (s && "cleanup" in s && typeof s.cleanup === "function") s.cleanup();
      }
      rerender = null;
    },
  };
}

// ------------------------------------------------------- fake socket.io-client

class FakeSocket {
  connected = false;
  active = true;
  handlers = new Map<string, ((...a: unknown[]) => void)[]>();
  constructor(
    public url: string,
    public opts: { transports: string[]; auth: { ticket: string } },
  ) {}
  on(event: string, fn: (...a: unknown[]) => void) {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), fn]);
    return this;
  }
  fire(event: string, ...args: unknown[]) {
    for (const fn of this.handlers.get(event) ?? []) fn(...args);
  }
  removeAllListeners() {
    this.handlers.clear();
    return this;
  }
  connect() {
    this.active = true;
    return this;
  }
  disconnect() {
    this.active = false;
    if (this.connected) {
      this.connected = false;
      this.fire("disconnect", "io client disconnect");
    }
    return this;
  }
  serverConnect() {
    this.connected = true;
    this.fire("connect");
  }
  transportDrop() {
    this.connected = false;
    this.fire("disconnect", "transport close");
  }
}

let sockets: FakeSocket[] = [];
const fakeIo = {
  io(url: string, opts: FakeSocket["opts"]) {
    const s = new FakeSocket(url, opts);
    sockets.push(s);
    return s;
  },
};

const ModuleAny = Module as unknown as {
  _load: (request: string, ...rest: unknown[]) => unknown;
};
const realLoad = ModuleAny._load;
ModuleAny._load = function (request: string, ...rest: unknown[]) {
  if (request === "react") return fakeReact;
  if (request === "socket.io-client") return fakeIo;
  return realLoad.call(this, request, ...rest);
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { useLiveQuizHost, liveSocketUrl, MAX_FIRST_CONNECT_ERRORS } =
  require("./useLiveQuizHost") as typeof import("./useLiveQuizHost");
ModuleAny._load = realLoad;

// ------------------------------------------------------------------- helpers

function stateAt(
  phase: LiveState["phase"],
  questionIndex: number,
  seq: number,
  answeredCount = 0,
): LiveState {
  const now = Date.now();
  return {
    gameId: "g1",
    title: "Quiz",
    phase,
    settings: {
      access: "PUBLIC",
      questionOnPhones: true,
      speedBonus: true,
      sound: true,
      secondsPerQuestion: 20,
      style: "CLASSIC",
    },
    questionIndex,
    questionCount: 3,
    question: null,
    openedAt: now,
    deadlineAt: now + 20_000,
    serverNow: now,
    playerCount: 2,
    answeredCount,
    paused: false,
    hostConnected: true,
    waitingCount: 2 - answeredCount,
    seq,
  };
}

beforeEach(() => {
  slots = [];
  queuedEffects = [];
  sockets = [];
  mock.timers.enable({ apis: ["setTimeout"] });
});

afterEach(() => {
  mock.timers.reset();
});

// --------------------------------------------------------------------- tests

test("liveSocketUrl strips trailing slashes from the server URL", () => {
  assert.equal(liveSocketUrl("https://api.example.com"), "https://api.example.com/live-quiz");
  assert.equal(liveSocketUrl("https://api.example.com/"), "https://api.example.com/live-quiz");
  assert.equal(liveSocketUrl("https://api.example.com//"), "https://api.example.com/live-quiz");
});

test("an older state arriving after a newer one is dropped", () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.serverConnect();
  s.fire("state", stateAt("open", 0, 3, 1));
  // The host pressed Next: the reveal state (seq 4) arrives first...
  s.fire("state", stateAt("reveal", 0, 4, 1));
  // ...then an answered-count state read on another instance before the move.
  s.fire("state", stateAt("open", 0, 3, 2));
  assert.equal(h.result.current.state?.phase, "reveal");
  assert.equal(h.result.current.state?.seq, 4);
  h.unmount();
});

test("a state with the same seq (answered count) is still applied", () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.serverConnect();
  s.fire("state", stateAt("open", 1, 6, 0));
  s.fire("state", stateAt("open", 1, 6, 1));
  assert.equal(h.result.current.state?.answeredCount, 1);
  h.unmount();
});

test("the seq guard starts again with a new ticket", () => {
  let ticket = "T1";
  const h = renderHook(() => useLiveQuizHost(ticket));
  sockets[0].serverConnect();
  sockets[0].fire("state", stateAt("open", 2, 9));
  ticket = "T2";
  rerender?.();
  assert.equal(sockets.length, 2);
  sockets[1].serverConnect();
  sockets[1].fire("state", stateAt("lobby", 0, 1));
  assert.equal(h.result.current.state?.phase, "lobby");
  h.unmount();
});

test("a handshake that keeps failing before the first connect ends as gone", () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  for (let i = 0; i < MAX_FIRST_CONNECT_ERRORS - 1; i++) {
    s.fire("connect_error", new Error("websocket error"));
  }
  assert.equal(h.result.current.status, "reconnecting");
  assert.equal(s.active, true);
  s.fire("connect_error", new Error("websocket error"));
  assert.equal(h.result.current.status, "gone");
  assert.equal(s.active, false, "stopped trying");
  h.unmount();
});

test("a handshake refusal socket.io will not retry is gone at once", () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.active = false;
  s.fire("connect_error", new Error("refused"));
  assert.equal(h.result.current.status, "gone");
  h.unmount();
});

test("connect errors after a first connect keep reconnecting", () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.serverConnect();
  s.transportDrop();
  for (let i = 0; i < MAX_FIRST_CONNECT_ERRORS * 2; i++) {
    s.fire("connect_error", new Error("websocket error"));
  }
  assert.equal(h.result.current.status, "reconnecting");
  assert.equal(s.active, true);
  s.serverConnect();
  assert.equal(h.result.current.status, "live");
  h.unmount();
});
