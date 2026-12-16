import { test } from "node:test";
import assert from "node:assert/strict";
import { endPrompt, playedQuestions } from "./endGame";
import type { LiveState } from "../../interfaces/LiveQuiz";

function stateOf(
  phase: LiveState["phase"],
  access: "SUBJECT" | "PUBLIC" = "SUBJECT",
  questionIndex = 0,
): LiveState {
  return {
    gameId: "g",
    title: "Quiz",
    phase,
    settings: {
      access,
      questionOnPhones: true,
      speedBonus: true,
      sound: true,
      secondsPerQuestion: 20,
      style: "CLASSIC",
    },
    questionIndex,
    questionCount: 5,
    question: null,
    openedAt: null,
    deadlineAt: null,
    serverNow: 0,
    playerCount: 3,
    answeredCount: 0,
    paused: false,
    hostConnected: true,
  };
}

test("endPrompt is none at the final screen", () => {
  assert.equal(endPrompt(stateOf("final"), 5), "none");
});

test("endPrompt asks about saving a SUBJECT game ended early", () => {
  assert.equal(endPrompt(stateOf("board", "SUBJECT", 1), 2), "ask-save");
});

test("endPrompt only confirms a PUBLIC game", () => {
  assert.equal(endPrompt(stateOf("board", "PUBLIC", 1), 2), "confirm-only");
});

test("endPrompt only confirms when no question was revealed", () => {
  assert.equal(endPrompt(stateOf("open", "SUBJECT", 0), 0), "confirm-only");
});

test("endPrompt only confirms a SUBJECT game in the lobby", () => {
  assert.equal(endPrompt(stateOf("lobby", "SUBJECT", -1), 0), "confirm-only");
});

test("playedQuestions counts revealed questions", () => {
  assert.equal(playedQuestions(stateOf("lobby", "SUBJECT", -1)), 0);
  assert.equal(playedQuestions(stateOf("open", "SUBJECT", 2)), 2);
  assert.equal(playedQuestions(stateOf("reveal", "SUBJECT", 2)), 3);
  assert.equal(playedQuestions(stateOf("board", "SUBJECT", 2)), 3);
  assert.equal(playedQuestions(stateOf("intro", "SUBJECT", 0)), 0);
});
