import { test } from "node:test";
import assert from "node:assert/strict";
import { lastGameKey, parseLastGame } from "./lastGame";

test("lastGameKey is per assignment", () => {
  assert.equal(lastGameKey("a1"), "live-quiz:last:a1");
});

test("parseLastGame reads what was written", () => {
  const g = { gameId: "g1", title: "Quiz", access: "SUBJECT" as const };
  assert.deepEqual(parseLastGame(JSON.stringify(g)), g);
});

test("parseLastGame refuses missing, broken or wrong-shaped values", () => {
  assert.equal(parseLastGame(null), null);
  assert.equal(parseLastGame("{"), null);
  assert.equal(parseLastGame("null"), null);
  assert.equal(parseLastGame(JSON.stringify({ gameId: "", title: "Q", access: "SUBJECT" })), null);
  assert.equal(parseLastGame(JSON.stringify({ gameId: "g", title: "Q", access: "X" })), null);
});

test("parseLastGame keeps repeating only when it is true", () => {
  const g = { gameId: "g1", title: "Quiz", access: "SUBJECT" as const };
  assert.deepEqual(parseLastGame(JSON.stringify({ ...g, repeating: true })), { ...g, repeating: true });
  assert.deepEqual(parseLastGame(JSON.stringify({ ...g, repeating: "yes" })), g);
});
