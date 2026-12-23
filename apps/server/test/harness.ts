// Test harness: a real Room with a fake clock, sockets and seeded randomness.
// Shared by the server tests and the client director tests.
import { freshShuffledDeck } from "@poker/engine";
import { randomAvatar, type RoomView, type ServerMsg } from "@poker/protocol";
import { newRoomState, Room } from "../src/room";

/** `auto`: the old automatic next hand (most tests); new rooms wait for the host's "Deal next hand". */
export function harness({ auto = true } = {}) {
  let now = 1_000_000;
  let id = 0;
  let seed = 1;
  const inbox = new Map<string, ServerMsg[]>();
  const closed: string[] = [];
  const state = newRoomState("TEST");
  state.settings.autoNextHand = auto;
  const room = new Room(state, {
    io: {
      send: (c, m) => inbox.set(c, [...(inbox.get(c) ?? []), m]),
      close: (c) => closed.push(c),
    },
    now: () => now,
    shuffle: () => freshShuffledDeck(),
    random: () => ((seed = (seed * 16807) % 2147483647) / 2147483647),
    newId: () => `id${++id}`,
  });
  const send = (conn: string, msg: object) => room.handle(conn, JSON.stringify(msg));
  const last = (conn: string) => [...(inbox.get(conn) ?? [])].reverse().find((m) => m.t === "state") as { view: RoomView } | undefined;
  const view = (conn: string) => last(conn)!.view;
  const errors = (conn: string) => (inbox.get(conn) ?? []).filter((m) => m.t === "error").map((m) => (m as { message: string }).message);
  const welcome = (conn: string) => (inbox.get(conn) ?? []).find((m) => m.t === "welcome") as { you: string; token: string };
  const join = (conn: string, name: string, avatar = randomAvatar(Math.random)) => {
    room.connect(conn);
    send(conn, { t: "join", name, avatar });
    return welcome(conn);
  };
  const advance = (ms: number) => {
    now += ms;
    room.alarm();
  };
  return { room, send, view, errors, join, advance, inbox, closed, get now() { return now; } };
}

/** Plays the current hand by calling/checking for whoever is to act. */
export function playOut(h: ReturnType<typeof harness>, conns: Record<number, string>) {
  for (let i = 0; i < 100; i++) {
    const v = h.view(Object.values(conns)[0]);
    if (!v.hand || v.hand.complete) return;
    const seat = v.hand.toAct!;
    const conn = conns[seat];
    const mine = h.view(conn).hand!.legal!;
    h.send(conn, { t: "act", handNo: v.handNo, action: mine.canCheck ? { type: "check" } : { type: "call" } });
  }
}
