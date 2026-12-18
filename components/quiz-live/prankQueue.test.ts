import test from "node:test";
import assert from "node:assert/strict";
import type { LiveItemEvent, LivePhase } from "../../interfaces/LiveQuiz";
import { bannerMs, dropsOn, latestPranks, nextBanner, afterId } from "./prankQueue";

function ev(id: string): LiveItemEvent {
  const party = { playerId: "p", name: "N", photo: "", before: 0, after: 0 };
  return { id, kind: "steal", by: party, to: party, amount: 200, at: 0 };
}

test("nextBanner: the first event when nothing has been shown", () => {
  assert.equal(nextBanner([ev("a"), ev("b")], null)?.id, "a");
});

test("nextBanner: the event after the one shown", () => {
  assert.equal(nextBanner([ev("a"), ev("b"), ev("c")], "a")?.id, "b");
  assert.equal(nextBanner([ev("a"), ev("b"), ev("c")], "b")?.id, "c");
});

test("nextBanner: null when the shown one is the last, or the queue is empty", () => {
  assert.equal(nextBanner([ev("a")], "a"), null);
  assert.equal(nextBanner([], null), null);
});

test("nextBanner: a shown id that was pushed out of the queue starts from the oldest", () => {
  assert.equal(nextBanner([ev("b"), ev("c")], "a")?.id, "b");
});

test("afterId lists everything newer than the id", () => {
  assert.deepEqual(afterId([ev("a"), ev("b"), ev("c")], "a").map((e) => e.id), ["b", "c"]);
  assert.deepEqual(afterId([ev("a")], null).map((e) => e.id), ["a"]);
  assert.deepEqual(afterId([ev("a")], "a"), []);
});

test("bannerMs: 3 s, or 1.5 s when more than 3 wait", () => {
  assert.equal(bannerMs(0), 3000);
  assert.equal(bannerMs(3), 3000);
  assert.equal(bannerMs(4), 1500);
  assert.equal(bannerMs(19), 1500);
});

test("dropsOn: banners are dropped when a question opens and at the end, never during play", () => {
  const drop: LivePhase[] = ["watch", "open", "closed", "final", "ended"];
  const keep: LivePhase[] = ["lobby", "intro", "reveal", "board", "play"];
  for (const p of drop) assert.equal(dropsOn(p), true, p);
  for (const p of keep) assert.equal(dropsOn(p), false, p);
});

test("latestPranks: the last 5, newest first", () => {
  const list = ["a", "b", "c", "d", "e", "f", "g"].map(ev);
  assert.deepEqual(latestPranks(list).map((e) => e.id), ["g", "f", "e", "d", "c"]);
  assert.deepEqual(latestPranks(list, 2).map((e) => e.id), ["g", "f"]);
  assert.deepEqual(latestPranks([ev("a")]).map((e) => e.id), ["a"]);
  assert.deepEqual(latestPranks([]), []);
});

test("latestPranks does not change the list it is given", () => {
  const list = [ev("a"), ev("b")];
  latestPranks(list);
  assert.deepEqual(list.map((e) => e.id), ["a", "b"]);
});
