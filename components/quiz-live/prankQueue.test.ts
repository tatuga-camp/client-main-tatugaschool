import test from "node:test";
import assert from "node:assert/strict";
import type { LiveItemEvent, LivePhase } from "../../interfaces/LiveQuiz";
import { addItems, bannerMs, latestPranks, nextBanner, afterId, showsBanners } from "./prankQueue";

function ev(id: string, at = 0): LiveItemEvent {
  const party = { playerId: "p", name: "N", photo: "", before: 0, after: 0 };
  return { id, kind: "steal", by: party, to: party, amount: 200, at };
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

test("showsBanners: only a Play game at play has a banner; no Classic scene does", () => {
  const classic: LivePhase[] = ["lobby", "intro", "watch", "open", "closed", "reveal", "board", "final", "ended"];
  for (const p of classic) assert.equal(showsBanners(p), false, p);
  assert.equal(showsBanners("play"), true);
});

test("addItems: new ids only, in the order they happened, at most max", () => {
  const live = [ev("c", 30)];
  // A reload's older events go before the live one already shown.
  const merged = addItems(live, [ev("a", 10), ev("b", 20), ev("c", 30)], 20);
  assert.deepEqual(merged.map((e) => e.id), ["a", "b", "c"]);
  assert.equal(addItems(merged, [ev("b", 20)], 20), merged, "nothing new: the same list");
  assert.deepEqual(addItems([ev("a", 5)], [ev("b", 5)], 20).map((e) => e.id), ["a", "b"], "a tie keeps arrival order");
  assert.deepEqual(addItems([ev("a", 1), ev("b", 2)], [ev("c", 3)], 2).map((e) => e.id), ["b", "c"]);
  assert.deepEqual(addItems([], [ev("x", 1), ev("x", 1)], 20).map((e) => e.id), ["x"]);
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
