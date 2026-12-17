import type {
  HostAck,
  HostAction,
  HostActionMsg,
  LivePhase,
  LiveStep,
} from "../../interfaces/LiveQuiz";

/**
 * The message for `host:action`. `next` and `skip` carry the step they were
 * sent from, so the server moves the game once even when two host tabs (or a
 * late auto-next) send for the same step: the second one no longer matches.
 */
export function hostActionMsg(
  action: HostAction,
  save?: boolean,
  from?: LiveStep | null,
): HostActionMsg {
  const msg: HostActionMsg = { action };
  if (save !== undefined) msg.save = save;
  if (from && (action === "next" || action === "skip")) {
    msg.from = { phase: from.phase, questionIndex: from.questionIndex };
  }
  return msg;
}

/** Phases where a question can be skipped (wire contract: intro, watch, open, closed). */
export function canSkip(phase: LivePhase): boolean {
  return phase === "intro" || phase === "watch" || phase === "open" || phase === "closed";
}

/** Pause holds the game between questions; the server refuses it while a question is open. */
export function canPause(phase: LivePhase): boolean {
  return (
    phase === "intro" ||
    phase === "watch" ||
    phase === "closed" ||
    phase === "reveal" ||
    phase === "board"
  );
}

/** While paused only Resume (or Skip / End) moves the game: no Next of any kind. */
export function canSendNext(state: { paused: boolean } | null): boolean {
  return !!state && !state.paused;
}

/**
 * What the screen does after the ack of a Next or Skip. 'phase' usually means
 * the game already moved on, but the server also answers it when the game did
 * not move (rate limit, Start just after the last player left): 'recheck'
 * means "allow sending again if the step is still the same a moment later".
 */
export function afterAck(ack: HostAck): "done" | "recheck" | "retry" {
  if (ack.ok) return "done";
  return ack.reason === "phase" ? "recheck" : "retry";
}
