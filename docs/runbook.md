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

Tests: `npm test` (195 unit tests: engine, server, client), `npm run typecheck`.

### Gotcha: stale dev servers
On Windows, if an older `wrangler`/`vite` is still running, a second wrangler also binds 8787 and every
request hangs silently (the page shows the table but no top bar). Check with
`Get-NetTCPConnection -LocalPort 8787,5173 -State Listen`. Only stop processes you started; otherwise run on
other ports:
```sh
cd apps/server && npx wrangler dev --port 8788 --inspector-port 9240
cd apps/client && POKER_SERVER=http://127.0.0.1:8788 npx vite --port 5180 --strictPort
```

### Blender (asset tooling, plan 1.5)
Blender 5.3.1 is installed at `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`. Run scripts headless:
`"<path>\blender.exe" -b -P tools/blender/<script>.py -- <args>`.

### Gotcha: room codes
Codes use `A–Z` and `2–9` only (no 0, 1, I, O), 4–8 characters. `?room=TEST1` silently shows Home.

## How to test a milestone (CLAUDE.md asks for real-browser checks)

1. Start the servers (above).
2. With the Playwright MCP: `browser_run_code_unsafe` with `filename: e2e/multitab.mcp.js` (set `PORT` at
   the top; it picks a fresh room code itself). It seats 3 players in isolated contexts, plays hands, and saves
   `.playwright-mcp/multi-<n>-p<i>.png`. **Read the screenshots**, don't only trust the log.
3. Close the extra contexts afterwards (the script closes old ones at start); several WebGL contexts make the
   software renderer crawl.
4. Size check: `e2e/shots.mcp.js` (same way) takes 3/8/15 players at five laptop sizes into `docs/shots/framing/`. Run it once per finished task; while working, check one size. Side pots: `e2e/sidepots.mcp.js` (set `ONLY` for one size).
5. Screenshots must go under the repo (the MCP refuses paths outside it); `.playwright-mcp/` is git-ignored.

## How the code is layered (and enforced)

Changing one layer must not break another. `apps/client/test/architecture.test.ts` fails if a file imports
across these lines; if it fails, move the shared thing into `shared/` instead of adding the import.

```
packages/engine     pure rules. Imports nothing.
packages/protocol   messages, settings, avatars. Imports engine + zod only.
apps/server         Room (pure, tested) + Durable Object adapter.
apps/client/src
  net/       WebSocket only                         may import: (nothing)
  state/     app store + stage (what the table shows) may import: net, shared
  director/  server events → stage, with timing      may import: state, audio, shared
  scene/     3D: reads the stage, never writes it    may import: state, audio, shared
  hud/       DOM UI: reads the stage, sends actions  may import: state, audio, shared
  lobby/     home + character creator               may import: state, audio, shared, scene
  audio/     sounds                                 may import: (nothing)
  shared/    small helpers used by several layers   may import: (nothing)
  main.tsx   wires everything together
```
- **Only the director writes the stage.** Scene and HUD read it. The game logic (server and engine) never
  knows about animation.
- **The director is split so timing can change safely:** `script.ts` (pure: event → steps), `timing.ts`
  (every pause in one table), `sync.ts` (pure: stage from the server view), `director.ts` (the runner).
- `apps/client/test/director.test.ts` plays random real hands (2–9 players, all-ins, rebuys) through the
  script and checks that the stage lands on the server's stacks, bets and pot after every batch. Run it
  after any change to the director or stage.

## Code map

| Path | What it does |
|---|---|
| `apps/client/src/main.tsx` | App routing: creator → home → table (`?room=CODE`) |
| `net/connection.ts` | WebSocket, token per room in localStorage, rejoin with backoff, ping |
| `state/store.ts` | App state (profile, view, chat, toasts, clock offset); `onBatch` / `onFx` listeners |
| `state/stage.ts` | What the table shows right now (stacks, bets, dealt cards, board, pot, moods, banner) |
| `state/ui.ts` | UI-only state (dialogs, panels) |
| `director/` | `script.ts`, `timing.ts`, `sync.ts`, `handTier.ts`, `director.ts` (see above) |
| `scene/layout.ts` | Table size, seat spots (equal arc length, your seat at the bottom), camera home |
| `scene/motion.ts` | Small tween/spring helpers for per-frame motion |
| `scene/Cards.tsx`, `cardAtlas.ts` | One InstancedMesh for all cards; canvas atlas; per-instance face + glow |
| `scene/Chips.tsx` | One InstancedMesh for every chip; piles (exact, from `shared/chips.ts`), bets, pot and side-pot piles, chips in flight |
| `scene/Character.tsx` | v1 procedural "Table Folk" (placeholder): moods and idle motion. Replaced by modelled, rigged characters in plan 4.5 |
| `scene/Seats.tsx` | Characters, badges (timer ring), bet/pot labels, turn marker, dealer button |
| `scene/Room.tsx`, `Table.tsx`, `StaticMerge.tsx` | Background room and table; static meshes merged per material |
| `scene/Scene.tsx` | Canvas, lights, limited camera (V / double-click resets), post-processing, `?perf` |
| `scene/framing.ts` | Camera fit per screen size and seat count; `SAFE` = the HUD safe zones (contract with the HUD layout). Tested in `test/framing.test.ts` |
| `scene/HeroHand.tsx` | Your two cards in their own pass (drei `<Hud>`): pop, flip, hover lift, glow, fold drop. Size and place from `heroLayout()` in `framing.ts` |
| `scene/Fx.tsx` | Chat bubbles, emotes, throwables |
| `hud/*` | Top bar (with the Seat ▾ menu), action bar, chat + emote dock buttons, host panel + ledger, dialogs, banner, toasts. The bottom strip must fit `SAFE.actionBar` |
| `lobby/*` | Home (create/join) and character creator with live preview |
| `shared/*` | `format.ts` (numbers), `CountUp.tsx`, `emotes.ts` (icons), `nav.ts` (home ↔ room), `chips.ts` (exact chip breakdown and side-pot split, pure, `test/chips.test.ts`) |
| `audio/sfx.ts` | Synthesized placeholder sounds, `play(name, size)` |
| `apps/server/test/harness.ts` | A real Room with fake clock/sockets; used by server and client tests |
| `e2e/multitab.mcp.js` | 3-player browser check for the Playwright MCP (set `PORT` at the top) |
| `e2e/shots.mcp.js` | Screenshot pass at the plan 2.7 sizes; reports badge/strip overlaps and console errors per shot |
| `e2e/sidepots.mcp.js` | Forces side pots (3 short-stacked bots, raise every turn); checks pill overlap and that pills add up to the pot |

Tests: `npm test` runs engine, server and client tests (195).
