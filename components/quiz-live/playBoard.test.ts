import test from "node:test";
import assert from "node:assert/strict";
import { barPercent, countdown, moreCount, shouldSendTimeUp } from "./playBoard";

test("countdown: null without a time target", () => {
  assert.equal(countdown(null, 1000, 0), null);
  assert.equal(countdown(undefined, 1000, 0), null);
});

test("countdown: mm:ss on the server clock", () => {
  // 6 min 12 s left on the server clock (client 1 s behind the server).
  const endsAt = 100_000 + 372_000;
  assert.deepEqual(countdown(endsAt, 99_000, 1000), { msLeft: 372_000, label: "06:12" });
});

test("countdown: rounds up partial seconds, so 0.4 s still shows 00:01", () => {
  assert.deepEqual(countdown(10_000, 9_600, 0), { msLeft: 400, label: "00:01" });
  assert.deepEqual(countdown(10_000, 9_000, 0), { msLeft: 1000, label: "00:01" });
});

test("countdown: never below 00:00", () => {
  assert.deepEqual(countdown(10_000, 10_000, 0), { msLeft: 0, label: "00:00" });
  assert.deepEqual(countdown(10_000, 50_000, 0), { msLeft: 0, label: "00:00" });
});

test("countdown: 20 minutes shows 20:00", () => {
  assert.deepEqual(countdown(1_200_000, 0, 0), { msLeft: 1_200_000, label: "20:00" });
});

test("barPercent: share of the points target, 0 to 100", () => {
  assert.equal(barPercent(2500, 5000), 50);
  assert.equal(barPercent(0, 5000), 0);
  assert.equal(barPercent(7000, 5000), 100);
  assert.equal(barPercent(-10, 3000), 0);
});

test("barPercent: null without a points target", () => {
  assert.equal(barPercent(100, null), null);
  assert.equal(barPercent(100, undefined), null);
  assert.equal(barPercent(100, 0), null);
});

test("moreCount: players not in the list, never negative", () => {
  const list = (shown: number, playerCount: number) => ({ top: new Array(shown).fill(null), playerCount });
  assert.equal(moreCount(list(30, 42)), 12);
  assert.equal(moreCount(list(30, 30)), 0);
  assert.equal(moreCount(list(5, 3)), 0);
});

test("moreCount: nothing before the first score list arrives", () => {
  assert.equal(moreCount(null), 0);
});

test("shouldSendTimeUp: only at 0, then every 2 s", () => {
  assert.equal(shouldSendTimeUp(1, null, 0), false);
  assert.equal(shouldSendTimeUp(0, null, 5000), true);
  assert.equal(shouldSendTimeUp(0, 5000, 6999), false);
  assert.equal(shouldSendTimeUp(0, 5000, 7000), true);
});

test("the page's tick loop sends play:time at 0 and every 2 s until the phase moves", () => {
  // Simulates live.tsx: a 250 ms tick, send when shouldSendTimeUp says so.
  const endsAt = 10_000;
  let last: number | null = null;
  const sent: number[] = [];
  for (let now = 8_000; now <= 17_000; now += 250) {
    const c = countdown(endsAt, now, 0);
    assert.ok(c);
    if (shouldSendTimeUp(c.msLeft, last, now)) {
      last = now;
      sent.push(now);
    }
  }
  assert.deepEqual(sent, [10_000, 12_000, 14_000, 16_000]);
});

test("countdown follows the server clock when the teacher's clock is wrong", () => {
  // Teacher clock 5 min behind the server: offset = +300 000.
  const c = countdown(1_000_000, 700_000 - 60_000, 300_000);
  assert.deepEqual(c, { msLeft: 60_000, label: "01:00" });
  // Teacher clock ahead by 5 min: reaches 0 on the server's time, not early.
  assert.equal(countdown(1_000_000, 1_000_000 + 300_000 - 1, -300_000)?.msLeft, 1);
});
