import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canSaveAtFinal,
  endPrompt,
  failedSaveOnLoad,
  gameStillOpen,
  playedQuestions,
  readyToAskEnd,
} from "./endGame";
import type { LiveFinal, LiveState } from "../../interfaces/LiveQuiz";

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
    waitingCount: 0,
    seq: 1,
  };
}

const finalOf = (playedAll: boolean, gradesSaved: boolean): LiveFinal => ({
  standings: [],
  playedAll,
  gradesSaved,
});

test("endPrompt is none at the final screen once the scores are saved", () => {
  assert.equal(endPrompt(stateOf("final", "SUBJECT", 4), 5, finalOf(true, true)), "none");
});

test("endPrompt asks about saving at final when a question was skipped (design 6.5)", () => {
  assert.equal(endPrompt(stateOf("final", "SUBJECT", 4), 5, finalOf(false, false)), "ask-save");
});

test("endPrompt asks about saving at final when the grade write failed", () => {
  assert.equal(endPrompt(stateOf("final", "SUBJECT", 4), 5, finalOf(true, false)), "ask-save");
});

test("endPrompt is none at final for a PUBLIC game", () => {
  assert.equal(endPrompt(stateOf("final", "PUBLIC", 4), 5, finalOf(false, false)), "none");
});

test("canSaveAtFinal: only a SUBJECT game at final with unsaved scores", () => {
  assert.equal(canSaveAtFinal(stateOf("final", "SUBJECT", 4), finalOf(false, false)), true);
  assert.equal(canSaveAtFinal(stateOf("final", "SUBJECT", 4), finalOf(true, true)), false);
  assert.equal(canSaveAtFinal(stateOf("final", "PUBLIC", 4), finalOf(false, false)), false);
  assert.equal(canSaveAtFinal(stateOf("ended", "SUBJECT", 4), finalOf(false, false)), false);
  assert.equal(canSaveAtFinal(stateOf("final", "SUBJECT", 4), null), false);
});

test("canSaveAtFinal: a failed save can be sent again at ended", () => {
  const ended = stateOf("ended", "SUBJECT", 4);
  // The teacher asked to save and the server reported gradesSaved: false.
  assert.equal(canSaveAtFinal(ended, finalOf(true, false), true), true);
  // Not asked (Don't save): no button at ended.
  assert.equal(canSaveAtFinal(ended, finalOf(true, false), false), false);
  // Saved on the retry: the button goes.
  assert.equal(canSaveAtFinal(ended, finalOf(true, true), true), false);
  assert.equal(canSaveAtFinal(stateOf("ended", "PUBLIC", 4), finalOf(true, false), true), false);
});

test("failedSaveOnLoad: a class game first seen at ended is a failed save to retry", () => {
  assert.equal(failedSaveOnLoad(stateOf("ended", "SUBJECT", 2)), true);
  assert.equal(failedSaveOnLoad(stateOf("ended", "PUBLIC", 2)), false);
  assert.equal(failedSaveOnLoad(stateOf("final", "SUBJECT", 4)), false);
  assert.equal(failedSaveOnLoad(stateOf("board", "SUBJECT", 2)), false);
  // After a reload the page passes it as saveAsked, so the retry button shows.
  const ended = stateOf("ended", "SUBJECT", 2);
  assert.equal(canSaveAtFinal(ended, finalOf(false, false), failedSaveOnLoad(ended)), true);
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

test("readyToAskEnd waits for `final` at the final screen (it arrives after state)", () => {
  assert.equal(readyToAskEnd(null, null), false);
  assert.equal(readyToAskEnd(stateOf("final", "SUBJECT", 4), null), false);
  assert.equal(readyToAskEnd(stateOf("final", "SUBJECT", 4), finalOf(true, true)), true);
  assert.equal(readyToAskEnd(stateOf("open", "SUBJECT", 2), null), true);
  assert.equal(readyToAskEnd(stateOf("lobby"), null), true);
});

test("gameStillOpen: a game on its final screen or ended is not still open", () => {
  assert.equal(gameStillOpen(stateOf("final", "SUBJECT", 4)), false);
  assert.equal(gameStillOpen(stateOf("ended", "SUBJECT", 4)), false);
  for (const phase of ["lobby", "intro", "watch", "open", "closed", "reveal", "board"] as const) {
    assert.equal(gameStillOpen(stateOf(phase)), true, phase);
  }
});

function playOf(phase: LiveState["phase"], end: "TIME" | "POINTS", questionIndex = 3): LiveState {
  const s = stateOf(phase, "SUBJECT", questionIndex);
  return {
    ...s,
    settings: { ...s.settings, style: "PLAY", end, endMinutes: 10, endPoints: 5000 },
  };
}

test("a Play class game is never asked about saving", () => {
  for (const end of ["TIME", "POINTS"] as const) {
    assert.equal(endPrompt(playOf("play", end), 0), "confirm-only");
    assert.equal(endPrompt(playOf("final", end), 4, finalOf(false, false)), "none");
  }
});

test("a Play class game never offers Save at final, ended or on reload", () => {
  for (const end of ["TIME", "POINTS"] as const) {
    assert.equal(canSaveAtFinal(playOf("final", end), finalOf(false, false)), false);
    assert.equal(canSaveAtFinal(playOf("ended", end), finalOf(false, false), true), false);
    assert.equal(failedSaveOnLoad(playOf("ended", end)), false);
  }
});

test("a Play game at play asks only to confirm, for class and public games", () => {
  const s = playOf("play", "TIME", -1);
  assert.equal(endPrompt(s, 0), "confirm-only");
  const pub = { ...s, settings: { ...s.settings, access: "PUBLIC" as const } };
  assert.equal(endPrompt(pub, 0), "confirm-only");
  assert.equal(gameStillOpen(s), true);
});
