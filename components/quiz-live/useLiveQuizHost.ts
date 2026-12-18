import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type {
  HostAck,
  HostAction,
  LiveFinal,
  LiveItemEvent,
  LiveItems,
  LivePlayer,
  LiveReveal,
  LiveScores,
  LiveState,
  LiveStep,
} from "../../interfaces/LiveQuiz";
import { hostActionMsg } from "./hostAction";
import { clockOffset } from "./liveClock";
import { addItems } from "./prankQueue";

type Status = "connecting" | "live" | "reconnecting" | "gone";

const GONE: HostAck = { ok: false, reason: "gone" };

/**
 * The server also drops a socket when it hits an error while the socket
 * connects (a failed Redis read), so a few server drops in a row are retried
 * before the game counts as gone. A received state resets the count.
 */
export const MAX_SERVER_DROPS = 3;
export const SERVER_DROP_RETRY_MS = 1000;

/** Handshake failures before the first connect, before the host gives up. */
export const MAX_FIRST_CONNECT_ERRORS = 5;

/** Item events kept for the prank banners and the latest-pranks list. */
export const MAX_ITEM_EVENTS = 20;

/** The live-quiz namespace URL; a trailing slash in the base would make it `//live-quiz`. */
export function liveSocketUrl(base: string | undefined): string {
  return `${(base ?? "").replace(/\/+$/, "")}/live-quiz`;
}

export function useLiveQuizHost(ticket: string | null): {
  status: Status;
  state: LiveState | null;
  players: LivePlayer[];
  reveal: LiveReveal | null;
  final: LiveFinal | null;
  /**
   * Item uses seen, newest last, at most MAX_ITEM_EVENTS, no duplicate ids:
   * live ones and those a (re)connect at play brings back (the `items`
   * message). For the latest-pranks list.
   */
  items: LiveItemEvent[];
  /** Only the item uses heard live (`item`), for the banners and their sound. */
  banners: LiveItemEvent[];
  /** Play: the live score list (best 30), null until the server sends one. */
  scores: LiveScores | null;
  offset: number;
  /** `from`: the step a `next` or `skip` was sent from (see hostActionMsg). */
  act(action: HostAction, save?: boolean, from?: LiveStep | null): Promise<HostAck>;
  kick(playerId: string): Promise<HostAck>;
  setSound(on: boolean): Promise<HostAck>;
  /** Play, TIME: tell the server this screen's clock reached `endsAt`. */
  timeUp(): void;
} {
  const [status, setStatus] = useState<Status>("connecting");
  const [state, setState] = useState<LiveState | null>(null);
  const [players, setPlayers] = useState<LivePlayer[]>([]);
  const [reveal, setReveal] = useState<LiveReveal | null>(null);
  const [final, setFinal] = useState<LiveFinal | null>(null);
  const [items, setItems] = useState<LiveItemEvent[]>([]);
  const [banners, setBanners] = useState<LiveItemEvent[]>([]);
  const [scores, setScores] = useState<LiveScores | null>(null);
  const [offset, setOffset] = useState(0);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!ticket) return;
    setStatus("connecting");
    setItems([]);
    setBanners([]);
    setScores(null);
    const socket = io(liveSocketUrl(process.env.NEXT_PUBLIC_SERVER_URL), {
      transports: ["websocket"],
      auth: { ticket },
    });
    socketRef.current = socket;
    let serverDrops = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    let connectedOnce = false;
    let firstConnectErrors = 0;
    // A state read on another server instance just before a phase move can
    // arrive after the newer one; showing it would put the screen back a step
    // whose Next was already sent. Equal seq repeats the same phase.
    let lastSeq = -Infinity;
    // Score lists come from every server instance, each at most once a
    // second; one read earlier can arrive after a newer one.
    let lastScoresAt = -Infinity;

    socket.on("connect", () => {
      connectedOnce = true;
      setStatus("live");
    });
    socket.on("disconnect", (reason) => {
      if (reason !== "io server disconnect") {
        setStatus("reconnecting");
        return;
      }
      // The server closed it: on purpose (bad or expired ticket, game over)
      // or after an error. Try again a few times, then give up.
      if (serverDrops >= MAX_SERVER_DROPS) {
        setStatus("gone");
        return;
      }
      serverDrops++;
      setStatus("reconnecting");
      retryTimer = setTimeout(() => {
        retryTimer = null;
        socket.connect();
      }, SERVER_DROP_RETRY_MS);
    });
    socket.on("connect_error", () => {
      // Not retrying (a handshake refusal), or a handshake that keeps failing
      // before the first connect (server down, origin check refusing us):
      // stop and show "connection lost" instead of loading forever.
      if (
        !socket.active ||
        (!connectedOnce && ++firstConnectErrors >= MAX_FIRST_CONNECT_ERRORS)
      ) {
        socket.disconnect();
        setStatus("gone");
        return;
      }
      setStatus("reconnecting");
    });

    socket.on("state", (next: LiveState) => {
      if (next.seq < lastSeq) return;
      lastSeq = next.seq;
      serverDrops = 0;
      setOffset(clockOffset(next.serverNow, Date.now()));
      setState(next);
      if (next.phase === "intro") setReveal(null);
    });
    socket.on("players", (list: LivePlayer[]) => setPlayers(list));
    socket.on("reveal", (r: LiveReveal) => setReveal(r));
    socket.on("final", (f: LiveFinal) => setFinal(f));
    socket.on("scores", (next: LiveScores) => {
      if (next.serverNow < lastScoresAt) return;
      lastScoresAt = next.serverNow;
      setScores(next);
    });
    socket.on("item", (e: LiveItemEvent) => {
      setItems((list) => addItems(list, [e], MAX_ITEM_EVENTS));
      setBanners((list) =>
        list.some((x) => x.id === e.id)
          ? list
          : [...list, e].slice(-MAX_ITEM_EVENTS),
      );
    });
    // Sent on connect at play (a reload): the latest pranks, oldest first,
    // for the list only. They already happened: no banner, no sound.
    socket.on("items", (backlog: LiveItems) => {
      if (!Array.isArray(backlog?.events)) return;
      setItems((list) => addItems(list, backlog.events, MAX_ITEM_EVENTS));
    });

    return () => {
      if (retryTimer !== null) clearTimeout(retryTimer);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [ticket]);

  const emit = useCallback(
    (event: string, payload: unknown): Promise<HostAck> => {
      const socket = socketRef.current;
      if (!socket || !socket.connected) return Promise.resolve(GONE);
      return socket
        .timeout(8000)
        .emitWithAck(event, payload)
        .then((ack: HostAck) => ack)
        .catch(() => GONE);
    },
    [],
  );

  const act = useCallback(
    (action: HostAction, save?: boolean, from?: LiveStep | null) =>
      emit("host:action", hostActionMsg(action, save, from)),
    [emit],
  );
  const kick = useCallback(
    (playerId: string) => emit("host:kick", { playerId }),
    [emit],
  );
  const setSound = useCallback(
    (sound: boolean) => emit("host:sound", { sound }),
    [emit],
  );

  const timeUp = useCallback(() => {
    // The answer does not matter: the move to final comes as `state`, and
    // the page sends again 2 s later while the phase has not moved.
    void emit("play:time", {});
  }, [emit]);

  return {
    status,
    state,
    players,
    reveal,
    final,
    items,
    banners,
    scores,
    offset,
    act,
    kick,
    setSound,
    timeUp,
  };
}
