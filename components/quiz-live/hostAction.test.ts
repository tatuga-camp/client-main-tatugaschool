import { test } from "node:test";
import assert from "node:assert/strict";
import { afterAck, canPause, canSendNext, canSkip, hostActionMsg } from "./hostAction";
import type { LivePhase } from "../../interfaces/LiveQuiz";

test("next and skip carry the step they were sent from, so a second tab's late next is refused", () => {
  assert.deepEqual(hostActionMsg("next", undefined, { phase: "intro", questionIndex: 2 }), {
    action: "next",
    from: { phase: "intro", questionIndex: 2 },
  });
  assert.deepEqual(hostActionMsg("skip", undefined, { phase: "open", questionIndex: 0 }), {
    action: "skip",
    from: { phase: "open", questionIndex: 0 },
  });
});

test("pause, resume and end carry no step; end keeps its save flag", () => {
  const from = { phase: "board" as const, questionIndex: 1 };
  assert.deepEqual(hostActionMsg("pause", undefined, from), { action: "pause" });
  assert.deepEqual(hostActionMsg("resume", undefined, from), { action: "resume" });
  assert.deepEqual(hostActionMsg("end", true), { action: "end", save: true });
  assert.deepEqual(hostActionMsg("end", false, from), { action: "end", save: false });
});

const ALL: LivePhase[] = ["lobby", "intro", "watch", "open", "closed", "reveal", "board", "final", "ended"];

test("skip is offered in intro, watch, open and closed only", () => {
  assert.deepEqual(ALL.filter(canSkip), ["intro", "watch", "open", "closed"]);
});

test("pause is offered between questions, never while a question is open", () => {
  assert.deepEqual(ALL.filter(canPause), ["intro", "watch", "closed", "reveal", "board"]);
});

test("no next while paused", () => {
  assert.equal(canSendNext({ paused: true }), false);
  assert.equal(canSendNext({ paused: false }), true);
  assert.equal(canSendNext(null), false);
});

test("afterAck: ok is done, 'phase' is checked again later, anything else is retried", () => {
  assert.equal(afterAck({ ok: true }), "done");
  // 'phase' also comes back when the game did not move (rate limit, the last
  // player left the lobby): the page checks again whether the step changed.
  assert.equal(afterAck({ ok: false, reason: "phase" }), "recheck");
  assert.equal(afterAck({ ok: false, reason: "gone" }), "retry");
  assert.equal(afterAck({ ok: false, reason: "not-host" }), "retry");
});
