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
  assert.equal(moreCount(42, 30), 12);
  assert.equal(moreCount(30, 30), 0);
  assert.equal(moreCount(3, 5), 0);
});

test("shouldSendTimeUp: only at 0, then every 2 s", () => {
  assert.equal(shouldSendTimeUp(1, null, 0), false);
  assert.equal(shouldSendTimeUp(0, null, 5000), true);
  assert.equal(shouldSendTimeUp(0, 5000, 6999), false);
  assert.equal(shouldSendTimeUp(0, 5000, 7000), true);
});
