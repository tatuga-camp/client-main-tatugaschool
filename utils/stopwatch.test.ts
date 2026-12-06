import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addStopwatchTime,
  defaultStopwatch,
  parseStopwatch,
  pauseStopwatch,
  resetStopwatch,
  setStopwatchDuration,
  settleStopwatch,
  startStopwatch,
  stopwatchDisplay,
  stopwatchRemaining,
} from "./stopwatch";

const T0 = 1_000_000;

test("a running timer counts from its end time, whoever is watching", () => {
  const running = startStopwatch(defaultStopwatch(), T0);
  assert.equal(running.status, "running");
  assert.equal(stopwatchRemaining(running, T0), 10_000);
  // Nothing ticked in between: closed, another page, a reload.
  assert.equal(stopwatchRemaining(running, T0 + 7_500), 2_500);
  assert.equal(stopwatchRemaining(running, T0 + 60_000), 0);
});

test("a timer survives being stored and read back", () => {
  const running = startStopwatch(defaultStopwatch(), T0);
  const restored = parseStopwatch(JSON.stringify(running));
  assert.deepEqual(restored, running);
  assert.equal(stopwatchRemaining(restored!, T0 + 4_000), 6_000);
});

test("pause keeps what is left and start carries on from it", () => {
  const paused = pauseStopwatch(startStopwatch(defaultStopwatch(), T0), T0 + 3_000);
  assert.equal(paused.status, "paused");
  assert.equal(stopwatchRemaining(paused, T0 + 99_000), 7_000);
  const again = startStopwatch(paused, T0 + 100_000);
  assert.equal(again.endAt, T0 + 107_000);
});

test("settle finishes a timer only once its end has passed", () => {
  const running = startStopwatch(defaultStopwatch(), T0);
  assert.equal(settleStopwatch(running, T0 + 9_999), running);
  const done = settleStopwatch(running, T0 + 10_000);
  assert.equal(done.status, "done");
  assert.equal(done.remainingMs, 0);
  assert.equal(settleStopwatch(done, T0 + 20_000), done);
});

test("a finished timer starts over from the set time; reset shows it", () => {
  const done = settleStopwatch(startStopwatch(defaultStopwatch(), T0), T0 + 10_000);
  assert.equal(resetStopwatch(done).remainingMs, 10_000);
  assert.equal(resetStopwatch(done).status, "idle");
  assert.equal(startStopwatch(done, T0 + 50_000).endAt, T0 + 60_000);
});

test("a zero timer does not start", () => {
  const zero = setStopwatchDuration(0);
  assert.equal(startStopwatch(zero, T0), zero);
});

test("adding time keeps a running timer running", () => {
  const running = startStopwatch(defaultStopwatch(), T0);
  const more = addStopwatchTime(running, 30_000, T0 + 4_000);
  assert.equal(more.status, "running");
  assert.equal(stopwatchRemaining(more, T0 + 4_000), 36_000);
  assert.equal(more.durationMs, 36_000);

  const paused = pauseStopwatch(running, T0 + 4_000);
  const idle = addStopwatchTime(paused, 5_000, T0 + 9_000);
  assert.equal(idle.status, "idle");
  assert.equal(idle.remainingMs, 11_000);
});

test("display rounds up so 0 shows only when time is up", () => {
  assert.equal(stopwatchDisplay(10_000).label, "00:10");
  assert.equal(stopwatchDisplay(9_001).label, "00:10");
  assert.equal(stopwatchDisplay(1).label, "00:01");
  assert.equal(stopwatchDisplay(0).label, "00:00");
  assert.equal(stopwatchDisplay(90 * 60_000).label, "90:00");
});

test("malformed stored timers are ignored", () => {
  assert.equal(parseStopwatch(null), null);
  assert.equal(parseStopwatch("not json"), null);
  assert.equal(parseStopwatch("null"), null);
  assert.equal(parseStopwatch('{"status":"running","durationMs":1,"remainingMs":1}'), null);
  assert.equal(parseStopwatch('{"status":"sleeping","durationMs":1,"remainingMs":1}'), null);
});
