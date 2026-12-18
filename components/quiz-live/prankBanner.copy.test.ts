import test from "node:test";
import assert from "node:assert/strict";
import { quizLiveLanguage as t } from "../../data/languages";
import { afterId, bannerMs, dropsOn, nextBanner } from "./prankQueue";
import type { LiveItemEvent } from "../../interfaces/LiveQuiz";
import { prankDetail } from "./PrankBanner";

test("banner wording: every kind, both languages, spec phrases", () => {
  assert.equal(t.prankDid("en", "steal", 200), "stole 200 points from");
  assert.equal(t.prankDid("en", "swap", 0), "swapped points with");
  assert.equal(t.prankDid("en", "meme", 0), "sent meme answers to");
  for (const k of ["steal", "swap", "meme"] as const) {
    assert.ok(t.prankDid("th", k, 200).length > 0);
    assert.notEqual(t.prankDid("th", k, 200), t.prankDid("en", k, 200));
  }
  assert.match(t.prankScore("en", 1200, 1000), /1,200 \u2192 1,000/);
  assert.ok(t.prankMemeNext("th").length > 0);
});

test("banner wording: a steal from a player with 0 points says it found nothing", () => {
  const p = (before: number, after: number) => ({ playerId: "p", name: "N", photo: "", before, after });
  const nothing: LiveItemEvent = {
    id: "z", kind: "steal", by: p(100, 100), to: p(0, 0), amount: 0, questionIndex: 0, at: 0,
  };
  for (const l of ["en", "th"] as const) {
    const did = t.prankDid(l, "steal", 0);
    const detail = prankDetail(l, nothing);
    assert.ok(!/\b0\b/.test(did), did);
    assert.ok(!/\b0\b/.test(detail), detail);
    assert.notEqual(did, t.prankDid(l, "steal", 200));
  }
  assert.equal(t.prankDid("en", "steal", 0), "tried to steal from");
  assert.equal(prankDetail("en", nothing), "but they had no points to take");
  // A real steal and a swap still show the victim's score; a meme its note.
  const steal = { ...nothing, amount: 200, to: p(1629, 1429) };
  assert.equal(prankDetail("en", steal), "1,629 \u2192 1,429 points");
  assert.equal(prankDetail("en", { ...nothing, kind: "swap", to: p(0, 2113) }), "0 \u2192 2,113 points");
  assert.equal(prankDetail("en", { ...nothing, kind: "meme" }), t.prankMemeNext("en"));
});

const ev = (id: string): LiveItemEvent => {
  const p = { playerId: "p", name: "N", photo: "", before: 0, after: 0 };
  return { id, kind: "swap", by: p, to: p, amount: 0, questionIndex: 0, at: 0 };
};

test("queue drain: 5 waiting go 1.5 s each, then the last ones 3 s; drop skips all", () => {
  const q = ["a", "b", "c", "d", "e", "f"].map(ev);
  let shown: string | null = null;
  const ms: number[] = [];
  for (let b = nextBanner(q, shown); b; b = nextBanner(q, shown)) {
    shown = b.id;
    ms.push(bannerMs(afterId(q, shown).length));
  }
  assert.deepEqual(ms, [1500, 1500, 3000, 3000, 3000, 3000]);
  // a drop marks the newest as done: nothing is left to show afterwards
  assert.equal(nextBanner(q, "f"), null);
  assert.equal(dropsOn("reveal"), false);
  assert.equal(dropsOn("intro"), false);
});
