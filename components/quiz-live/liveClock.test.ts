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

import { targetLabel } from "./liveClock";
import type { LiveState } from "../../interfaces/LiveQuiz";

const playState = (o: Partial<LiveState["settings"]>, endsAt: number | null = null) =>
  ({
    settings: {
      access: "SUBJECT",
      questionOnPhones: true,
      speedBonus: true,
      sound: true,
      secondsPerQuestion: 20,
      style: "PLAY",
      ...o,
    },
    endsAt,
  }) as unknown as LiveState;

test("targetLabel is null for a game that ends once or has no end set", () => {
  assert.equal(targetLabel(playState({ end: "ONCE" }), 0, 0), null);
  assert.equal(targetLabel(playState({}), 0, 0), null);
});

test("targetLabel gives the point target of a POINTS game", () => {
  assert.deepEqual(targetLabel(playState({ end: "POINTS", endPoints: 5000 }), 0, 0), {
    kind: "points",
    points: 5000,
  });
  assert.equal(targetLabel(playState({ end: "POINTS", endPoints: null }), 0, 0), null);
});

test("targetLabel counts a TIME game down on the server clock", () => {
  const s = playState({ end: "TIME", endMinutes: 10 }, 1_000_000);
  // client 400_000 + offset 100_000 = server 500_000 -> 500_000 ms left
  assert.deepEqual(targetLabel(s, 400_000, 100_000), { kind: "time", msLeft: 500_000 });
});

test("targetLabel says last round once the time is up, and nothing before the game started", () => {
  const s = playState({ end: "TIME", endMinutes: 10 }, 1_000);
  assert.deepEqual(targetLabel(s, 1_000, 0), { kind: "last" });
  assert.deepEqual(targetLabel(s, 5_000, 0), { kind: "last" });
  assert.equal(targetLabel(playState({ end: "TIME", endMinutes: 10 }, null), 5_000, 0), null);
});
