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
  /** What the hook emitted with an ack, and how the fake server answers. */
  emitted: { event: string; payload: unknown; timeoutMs: number | null }[] = [];
  ackWith: unknown = { ok: true };
  private nextTimeout: number | null = null;
  timeout(ms: number) {
    this.nextTimeout = ms;
    return this;
  }
  emitWithAck(event: string, payload: unknown) {
    this.emitted.push({ event, payload, timeoutMs: this.nextTimeout });
    this.nextTimeout = null;
    return this.ackWith instanceof Error
      ? Promise.reject(this.ackWith)
      : Promise.resolve(this.ackWith);
  }
  serverDrop() {
    this.connected = false;
    this.fire("disconnect", "io server disconnect");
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

test("the host socket is WebSocket-only, on /live-quiz, with the ticket in the handshake", () => {
  const before = process.env.NEXT_PUBLIC_SERVER_URL;
  process.env.NEXT_PUBLIC_SERVER_URL = "https://api.example.com/";
  try {
    const h = renderHook(() => useLiveQuizHost("TICKET"));
    const s = sockets[0];
    assert.equal(s.url, "https://api.example.com/live-quiz");
    assert.deepEqual(s.opts.transports, ["websocket"]);
    assert.deepEqual(s.opts.auth, { ticket: "TICKET" });
    h.unmount();
  } finally {
    if (before === undefined) delete process.env.NEXT_PUBLIC_SERVER_URL;
    else process.env.NEXT_PUBLIC_SERVER_URL = before;
  }
});

test("no ticket yet: no socket is opened", () => {
  const h = renderHook(() => useLiveQuizHost(null));
  assert.equal(sockets.length, 0);
  assert.equal(h.result.current.state, null);
  h.unmount();
});

test("the reveal stays through the board and is cleared by the next intro", () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.serverConnect();
  const reveal = {
    questionIndex: 0,
    correctChoices: [1],
    acceptedAnswers: [],
    choiceCounts: [0, 2],
    top: [],
  };
  s.fire("state", stateAt("reveal", 0, 5));
  s.fire("reveal", reveal);
  s.fire("state", stateAt("board", 0, 6));
  assert.deepEqual(h.result.current.reveal, reveal);
  s.fire("state", stateAt("intro", 1, 7));
  assert.equal(h.result.current.reveal, null);
  h.unmount();
});

test("a host that reloads in the board phase gets the board's reveal (server re-sends it on connect)", () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.serverConnect();
  // The gateway sends state, then reveal, to a socket that connects mid-board.
  s.fire("state", stateAt("board", 2, 20));
  s.fire("reveal", { questionIndex: 2, correctChoices: [0], acceptedAnswers: [], choiceCounts: [1], top: [] });
  assert.equal(h.result.current.reveal?.questionIndex, 2);
  h.unmount();
});

test("server drops are retried a few times, a state resets the count, then the game is gone", () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.serverConnect();
  for (let i = 0; i < 3; i++) {
    s.serverDrop();
    assert.equal(h.result.current.status, "reconnecting");
    mock.timers.tick(1000);
    s.serverConnect();
  }
  // A received state resets the count: three more drops are retried.
  s.fire("state", stateAt("open", 0, 1));
  for (let i = 0; i < 3; i++) {
    s.serverDrop();
    assert.equal(h.result.current.status, "reconnecting");
    mock.timers.tick(1000);
    s.serverConnect();
  }
  // No state since: the fourth drop in a row is final.
  s.serverDrop();
  assert.equal(h.result.current.status, "gone");
  h.unmount();
});

test("act sends host:action with the step for next, with an 8 s ack timeout", async () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.serverConnect();
  const ack = await h.result.current.act("next", undefined, { phase: "closed", questionIndex: 3 });
  assert.deepEqual(ack, { ok: true });
  assert.deepEqual(s.emitted, [
    {
      event: "host:action",
      payload: { action: "next", from: { phase: "closed", questionIndex: 3 } },
      timeoutMs: 8000,
    },
  ]);
  s.ackWith = { ok: false, reason: "phase" };
  assert.deepEqual(await h.result.current.act("end", true), { ok: false, reason: "phase" });
  assert.deepEqual(s.emitted[1].payload, { action: "end", save: true });
  h.unmount();
});

test("kick and sound use their own events", async () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.serverConnect();
  await h.result.current.kick("p9");
  await h.result.current.setSound(false);
  assert.deepEqual(
    s.emitted.map((e) => [e.event, e.payload]),
    [
      ["host:kick", { playerId: "p9" }],
      ["host:sound", { sound: false }],
    ],
  );
  h.unmount();
});

test("an action while disconnected, or one whose ack times out, answers 'gone'", async () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  assert.deepEqual(await h.result.current.act("next"), { ok: false, reason: "gone" });
  assert.equal(s.emitted.length, 0, "nothing sent before the socket connects");
  s.serverConnect();
  s.ackWith = new Error("operation has timed out");
  assert.deepEqual(await h.result.current.act("pause"), { ok: false, reason: "gone" });
  h.unmount();
});

function itemEvent(id: string) {
  const party = { playerId: "p", name: "N", photo: "", before: 0, after: 0 };
  return { id, kind: "steal", by: party, to: party, amount: 200, at: 1 };
}

test("item events are kept newest last, without duplicates, at most 20", () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.serverConnect();
  assert.deepEqual(h.result.current.items, []);
  s.fire("item", itemEvent("a"));
  s.fire("item", itemEvent("b"));
  s.fire("item", itemEvent("a"));
  assert.deepEqual(h.result.current.items.map((e) => e.id), ["a", "b"]);
  for (let i = 0; i < 25; i++) s.fire("item", itemEvent(`x${i}`));
  const ids = h.result.current.items.map((e) => e.id);
  assert.equal(ids.length, 20);
  assert.equal(ids[19], "x24");
  assert.equal(ids[0], "x5");
  h.unmount();
});

function itemAt(id: string, at: number) {
  return { ...itemEvent(id), at };
}

test("a reload's items message fills the list in order but no banner; live items do both", () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.serverConnect();
  s.fire("item", itemAt("live", 50));
  s.fire("items", { events: [itemAt("old1", 10), itemAt("old2", 20), itemAt("live", 50)] });
  assert.deepEqual(h.result.current.items.map((e) => e.id), ["old1", "old2", "live"]);
  assert.deepEqual(h.result.current.banners.map((e) => e.id), ["live"]);
  // A reconnect sends them again: nothing doubles.
  s.fire("items", { events: [itemAt("old1", 10), itemAt("old2", 20)] });
  assert.equal(h.result.current.items.length, 3);
  s.fire("item", itemAt("new", 60));
  assert.deepEqual(h.result.current.items.map((e) => e.id), ["old1", "old2", "live", "new"]);
  assert.deepEqual(h.result.current.banners.map((e) => e.id), ["live", "new"]);
  // A malformed message changes nothing.
  s.fire("items", { events: null });
  s.fire("items", null);
  assert.equal(h.result.current.items.length, 4);
  h.unmount();
});

test("items start again with a new ticket", () => {
  let ticket = "T1";
  const h = renderHook(() => useLiveQuizHost(ticket));
  sockets[0].serverConnect();
  sockets[0].fire("item", itemEvent("a"));
  ticket = "T2";
  rerender?.();
  assert.deepEqual(h.result.current.items, []);
  assert.deepEqual(h.result.current.banners, []);
  h.unmount();
});

function scoresAt(serverNow: number, names: string[], playerCount = names.length) {
  return {
    top: names.map((n, i) => ({
      playerId: n, name: n, photo: "", gameScore: 1000 - i, place: i + 1, placeChange: 0,
    })),
    playerCount,
    serverNow,
  };
}

test("scores: null until the server sends the live score list, then the latest", () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.serverConnect();
  assert.equal(h.result.current.scores, null);
  s.fire("scores", scoresAt(1000, ["a", "b"]));
  assert.deepEqual(h.result.current.scores?.top.map((r) => r.playerId), ["a", "b"]);
  s.fire("scores", scoresAt(2000, ["b", "a"], 40));
  assert.deepEqual(h.result.current.scores?.top.map((r) => r.playerId), ["b", "a"]);
  assert.equal(h.result.current.scores?.playerCount, 40);
  h.unmount();
});

test("scores: an older list arriving after a newer one is dropped", () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  s.serverConnect();
  s.fire("scores", scoresAt(2000, ["b", "a"]));
  s.fire("scores", scoresAt(1000, ["a", "b"]));
  assert.deepEqual(h.result.current.scores?.top.map((r) => r.playerId), ["b", "a"]);
  h.unmount();
});

test("scores start again with a new ticket", () => {
  let ticket = "T1";
  const h = renderHook(() => useLiveQuizHost(ticket));
  sockets[0].serverConnect();
  sockets[0].fire("scores", scoresAt(1000, ["a"]));
  ticket = "T2";
  rerender?.();
  assert.equal(h.result.current.scores, null);
  sockets[1].serverConnect();
  sockets[1].fire("scores", scoresAt(500, ["z"]));
  assert.deepEqual(h.result.current.scores?.top.map((r) => r.playerId), ["z"]);
  h.unmount();
});

test("timeUp sends play:time with an empty payload, and nothing while disconnected", async () => {
  const h = renderHook(() => useLiveQuizHost("T1"));
  const s = sockets[0];
  h.result.current.timeUp();
  assert.equal(s.emitted.length, 0);
  s.serverConnect();
  h.result.current.timeUp();
  assert.deepEqual(
    s.emitted.map((e) => [e.event, e.payload]),
    [["play:time", {}]],
  );
  // A failed ack is swallowed (the page sends again 2 s later).
  s.ackWith = new Error("operation has timed out");
  assert.doesNotThrow(() => h.result.current.timeUp());
  await Promise.resolve();
  h.unmount();
});
