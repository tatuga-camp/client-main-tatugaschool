import { test } from "node:test";
import assert from "node:assert/strict";
import { clockOffset, remainingMs, placeMoves } from "./liveClock";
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
