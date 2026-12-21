// Cloudflare Worker entry: routes /api/room/:code to one Durable Object per room and serves the
// built client for everything else. The Room class holds all game logic; this file is plumbing.
import { DurableObject } from "cloudflare:workers";
import { freshShuffledDeck } from "@poker/engine";
import type { ServerMsg } from "@poker/protocol";
import { newRoomState, Room, type RoomState } from "./room";

export interface Env {
  ROOMS: DurableObjectNamespace<PokerRoom>;
  ASSETS?: Fetcher;
}

const CODE = /^[A-Z2-9]{4,8}$/;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/api\/room\/([^/]+)\/ws$/);
    if (m) {
      const code = m[1].toUpperCase();
      if (!CODE.test(code)) return new Response("bad room code", { status: 400 });
      if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      const fwd = new Request(req, { headers: new Headers(req.headers) });
      fwd.headers.set("x-room-code", code);
      return stub.fetch(fwd);
    }
    if (url.pathname === "/api/health") return new Response("ok");
    if (env.ASSETS) return env.ASSETS.fetch(req);
    return new Response("not found", { status: 404 });
  },
};

interface Attachment {
  conn: string;
  member: string | null;
}

export class PokerRoom extends DurableObject<Env> {
  private room: Room | null = null;

  private async load(code?: string): Promise<Room> {
    if (this.room) return this.room;
    const saved = await this.ctx.storage.get<RoomState>("state");
    const state = saved ?? newRoomState(code ?? "ROOM");
    this.room = new Room(state, {
      io: {
        send: (conn, msg: ServerMsg) => {
          for (const ws of this.ctx.getWebSockets(conn)) {
            try {
              ws.send(JSON.stringify(msg));
            } catch {
              /* socket already closing */
            }
          }
        },
        close: (conn) => {
          for (const ws of this.ctx.getWebSockets(conn)) ws.close(4000, "kicked");
        },
      },
      now: () => Date.now(),
      shuffle: () => freshShuffledDeck(),
      random: () => Math.random(),
      newId: () => crypto.randomUUID().replace(/-/g, "").slice(0, 16),
    });
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      if (a) this.room.restore(a.conn, a.member);
    }
    return this.room;
  }

  private async persist() {
    const room = this.room!;
    await this.ctx.storage.put("state", room.state);
    const next = room.nextAlarm();
    if (next === null) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(Math.max(Date.now() + 50, next));
  }

  async fetch(req: Request): Promise<Response> {
    const room = await this.load(req.headers.get("x-room-code") ?? undefined);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const conn = crypto.randomUUID();
    this.ctx.acceptWebSocket(server, [conn]);
    server.serializeAttachment({ conn, member: null } satisfies Attachment);
    room.connect(conn);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const room = await this.load();
    const a = ws.deserializeAttachment() as Attachment;
    if (typeof message !== "string" || message.length > 4096) return;
    room.handle(a.conn, message);
    const member = room.memberOf(a.conn);
    if (member !== a.member) ws.serializeAttachment({ conn: a.conn, member } satisfies Attachment);
    await this.persist();
  }

  async webSocketClose(ws: WebSocket) {
    const room = await this.load();
    const a = ws.deserializeAttachment() as Attachment | null;
    if (a) room.disconnect(a.conn);
    await this.persist();
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws);
  }

  async alarm() {
    const room = await this.load();
    room.alarm();
    await this.persist();
  }
}
