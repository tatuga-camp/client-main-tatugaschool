import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clockOffset,
  everyoneAnswered,
  graceOver,
  LIVE_LATE_GRACE_MS,
  placeMoves,
  remainingMs,
} from "./liveClock";
import type { LiveStanding } from "../../interfaces/LiveQuiz";

const s = (playerId: string, place: number): LiveStanding => ({
  playerId, name: playerId, photo: "", gameScore: 0, place, placeChange: 0,
});

test("clockOffset is server minus client", () => {
  assert.equal(clockOffset(1000, 400), 600);
});

test("remainingMs counts down to the deadline", () => {
  assert.equal(remainingMs(5000, 600, 4000), 400);
});

test("remainingMs is 0 past the deadline and with no deadline", () => {
  assert.equal(remainingMs(5000, 600, 9000), 0);
  assert.equal(remainingMs(null, 600, 4000), 0);
});

test("placeMoves lists only players whose place changed", () => {
  const moves = placeMoves(
    [s("a", 1), s("b", 2), s("c", 3)],
    [s("b", 1), s("a", 2), s("c", 3), s("d", 4)],
  );
  assert.deepEqual(moves, [
    { playerId: "b", from: 2, to: 1 },
    { playerId: "a", from: 1, to: 2 },
  ]);
});

test("graceOver waits 500 ms past the deadline on the server clock", () => {
  assert.equal(LIVE_LATE_GRACE_MS, 500);
  // server now = clientNow + offset
  assert.equal(graceOver(5000, 600, 4400), false); // exactly at the deadline
  assert.equal(graceOver(5000, 600, 4899), false); // 499 ms over
  assert.equal(graceOver(5000, 600, 4900), true); // 500 ms over
  assert.equal(graceOver(null, 600, 9000), false);
});

test("everyoneAnswered waits only for connected players with no answer", () => {
  // (waitingCount, answeredCount)
  assert.equal(everyoneAnswered(0, 3), true);
  assert.equal(everyoneAnswered(1, 2), false);
  // Nobody has answered (or every phone has dropped): the timer decides.
  assert.equal(everyoneAnswered(0, 0), false);
  // 30 players, 1 phone dropped without answering, the other 29 answered:
  // the dropped phone no longer holds the question open.
  assert.equal(everyoneAnswered(0, 29), true);
  // 30 players, 3 answered then locked their phones, 24 of the 27 still
  // connected have answered: 3 connected players are still thinking.
  assert.equal(everyoneAnswered(3, 27), false);
});
