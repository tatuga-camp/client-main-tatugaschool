import test from "node:test";
import assert from "node:assert/strict";
import { quizLiveLanguage as t } from "../../data/languages";
import { afterId, bannerMs, dropsOn, nextBanner } from "./prankQueue";
import type { LiveItemEvent } from "../../interfaces/LiveQuiz";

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
