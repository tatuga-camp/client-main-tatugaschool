import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type {
  HostAck,
  HostAction,
  LiveFinal,
  LivePlayer,
  LiveReveal,
  LiveState,
  LiveStep,
} from "../../interfaces/LiveQuiz";
import { hostActionMsg } from "./hostAction";
import { clockOffset } from "./liveClock";

type Status = "connecting" | "live" | "reconnecting" | "gone";

const GONE: HostAck = { ok: false, reason: "gone" };

export function useLiveQuizHost(ticket: string | null): {
  status: Status;
  state: LiveState | null;
  players: LivePlayer[];
  reveal: LiveReveal | null;
  final: LiveFinal | null;
  offset: number;
  /** `from`: the step a `next` or `skip` was sent from (see hostActionMsg). */
  act(action: HostAction, save?: boolean, from?: LiveStep | null): Promise<HostAck>;
  kick(playerId: string): Promise<HostAck>;
  setSound(on: boolean): Promise<HostAck>;
} {
  const [status, setStatus] = useState<Status>("connecting");
  const [state, setState] = useState<LiveState | null>(null);
  const [players, setPlayers] = useState<LivePlayer[]>([]);
  const [reveal, setReveal] = useState<LiveReveal | null>(null);
  const [final, setFinal] = useState<LiveFinal | null>(null);
  const [offset, setOffset] = useState(0);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!ticket) return;
    setStatus("connecting");
    const socket = io(`${process.env.NEXT_PUBLIC_SERVER_URL}/live-quiz`, {
      transports: ["websocket"],
      auth: { ticket },
    });
    socketRef.current = socket;

    socket.on("connect", () => setStatus("live"));
    socket.on("disconnect", (reason) => {
      // The server closed it on purpose (bad or expired ticket, game over):
      // reconnecting would not help.
      setStatus(reason === "io server disconnect" ? "gone" : "reconnecting");
    });
    socket.on("connect_error", () => setStatus("reconnecting"));

    socket.on("state", (next: LiveState) => {
      setOffset(clockOffset(next.serverNow, Date.now()));
      setState(next);
      if (next.phase === "intro") setReveal(null);
    });
    socket.on("players", (list: LivePlayer[]) => setPlayers(list));
    socket.on("reveal", (r: LiveReveal) => setReveal(r));
    socket.on("final", (f: LiveFinal) => setFinal(f));

    return () => {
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

  return { status, state, players, reveal, final, offset, act, kick, setSound };
}
