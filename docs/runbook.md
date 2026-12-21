# Runbook

How to run, test and find your way around the code. **Progress and the current task live in
[plan.md](plan.md)**; read that first in a new session.

## How to run it

```sh
npm install
npm run dev          # room server (wrangler) :8787 + client (vite) :5173
```
Open http://localhost:5173, make a character, **Create a room**, then **Sit here** on a seat. As host,
**Add bot** a few times and **Start game**. Add `&perf` to the URL for fps and draw calls.

To play as several people on one machine, open the room link in different browser profiles or a
private window (each profile = one player; the same profile in two tabs is the same player).

Tests: `npm test` (101 unit tests), `npm run typecheck`.

### Gotcha: stale dev servers
On Windows, if an older `wrangler`/`vite` is still running, a second wrangler also binds 8787 and every
request hangs silently (the page shows the table but no top bar). Check with
`Get-NetTCPConnection -LocalPort 8787,5173 -State Listen`. Only stop processes you started; otherwise run on
other ports:
```sh
cd apps/server && npx wrangler dev --port 8788 --inspector-port 9240
cd apps/client && POKER_SERVER=http://127.0.0.1:8788 npx vite --port 5180 --strictPort
```

### Gotcha: room codes
Codes use `A–Z` and `2–9` only (no 0, 1, I, O), 4–8 characters. `?room=TEST1` silently shows Home.

## How to test a milestone (CLAUDE.md asks for real-browser checks)

1. Start the servers (above).
2. With the Playwright MCP: `browser_run_code_unsafe` with `filename: e2e/multitab.mcp.js` (edit the port
   and use a fresh room code). It seats 3 players in isolated contexts, plays hands, and saves
   `.playwright-mcp/multi-<n>-p<i>.png`. **Read the screenshots**, don't only trust the log.
3. Close the extra contexts afterwards (the script closes old ones at start); several WebGL contexts make the
   software renderer crawl.
4. Screenshots must go under the repo (the MCP refuses paths outside it); `.playwright-mcp/` is git-ignored.

## Code map (client, new this session)

| Path | What it does |
|---|---|
| `apps/client/src/main.tsx` | App routing: creator → home → table (`?room=CODE`) |
| `net/connection.ts` | WebSocket, token per room in localStorage, rejoin with backoff, ping |
| `state/store.ts` | App state (profile, view, chat, toasts, clock offset); `onBatch` / `onFx` listeners |
| `state/stage.ts` | What the table shows right now (stacks, bets, dealt cards, board, pot, moods, banner) |
| `director/director.ts` | Plays server event batches into the stage with timing, then `syncFromView` |
| `scene/layout.ts` | Table size, seat spots (equal arc length, your seat at the bottom), camera home |
| `scene/Cards.tsx`, `cardAtlas.ts` | One InstancedMesh for all cards; canvas atlas; per-instance face + glow |
| `scene/Chips.tsx` | One InstancedMesh for every chip; piles, bets, pot, chips in flight |
| `scene/Character.tsx` | Procedural "Table Folk" from the avatar schema, moods and idle motion |
| `scene/Seats.tsx` | Characters, badges (timer ring), bet/pot labels, turn marker, dealer button |
| `scene/Room.tsx`, `Table.tsx`, `StaticMerge.tsx` | Background room and table; static meshes merged per material |
| `scene/Scene.tsx` | Canvas, lights, limited camera (V / double-click resets), post-processing, `?perf` |
| `scene/Fx.tsx` | Chat bubbles, emotes, throwables |
| `hud/*` | Top bar, action bar, chat + emotes, host panel + ledger, dialogs, banner, toasts |
| `lobby/*` | Home (create/join) and character creator with live preview |
| `audio/sfx.ts` | Synthesized placeholder sounds, `play(name, size)` |

Rules engine, protocol and server are unchanged this session (see `docs/plan.md`).

