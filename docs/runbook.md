# Runbook

How to run, test and find your way around. **Progress lives in [plan.md](plan.md)** (read its MARKER first).

## Docs: which one for which job (open only what the task needs)

| Doc | Open it when |
|---|---|
| `plan.md` | Always first: MARKER, current step, test levels |
| `runbook.md` (this) | Running, testing, browser checks, finding code |
| `assets.md` | Blender, `npm run asset`, mascot/room scripts, downloads |
| `art-direction.md` | Visual work (look v4: palette, light, mascot, perf budget) |
| `design.md` | Game-feel rules, feature ideas, host settings, stack (rarely) |
| `decisions.md` | Before changing something that was decided; log new decisions |
| `feedback.md` | Closing a step (what got built), or reading your notes |
| `credits.md` | Adding any third-party asset |
| `archive/history.md` | Background on finished tasks and old sessions (rarely) |

## How to run it

```sh
npm install
npm run dev          # room server (wrangler) :8787 + client (vite) :5173
```
Open http://localhost:5173, make a character, **Create a room**, then **Sit here** on a seat. As host,
**Add bot** a few times and **Start game**. Add `&perf` to the URL for fps and draw calls.

To play as several people on one machine, open the room link in different browser profiles or a
private window (each profile = one player; the same profile in two tabs is the same player).

Tests: `npm test` (about 226 unit tests: engine, server, client; ~2 s), `npm run typecheck`.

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

## Browser checks (Playwright MCP)

When to run which is in `docs/plan.md` "How much to test"; most changes need no browser at all.

1. Start the servers (above). Each script sets `PORT` at the top (5173) and picks a fresh room code.
2. Run with `browser_run_code_unsafe` and `filename: e2e/<script>`:
   - `shots.mcp.js`: `MODE = 'quick'` (8/12 players × 1280×720, 1920×1080) or `'full'` (3/8/12 × five
     sizes), into `docs/shots/framing/`. Reports overlaps, timeouts and console errors per shot.
   - `sidepots.mcp.js`: forces side pots with short-stacked bots; checks pills add up and don't overlap,
     and that the banner never sits over your turn. One size by default (`ONLY`).
   - `hud.mcp.js`: host panel, ledger, buy-in dialog, toasts (a guest joins) and 12p bet pills at 1280×720.
     A second player needs a different look: the server refuses identical characters ("look taken").
   - `audio.mcp.js`: the sound sprite loads after the first click (and nothing else: no loops), no errors, Sound menu, mix kept after reload.
   - `slice.mcp.js`: the `?slice` vertical slice (plan 1.6) at 1280×720 and 1920×1080, game and close views, into
     `docs/shots/slice/`; logs fps, draw calls, triangles, texture MB and which models loaded. No server room needed.
   - `multitab.mcp.js`: 3 players in separate contexts (hole cards stay private); milestones only.
3. **Read the screenshots**, don't only trust the log. Paths must be under the repo; `.playwright-mcp/` is
   git-ignored. Scripts close old contexts at start; several WebGL contexts make the software renderer crawl.
4. A "timeout" line means no screenshot was taken in time (slow 12-player hands), not a broken layout.

## Departments (each folder is one job; change one without touching the others)

`apps/client/test/architecture.test.ts` fails if a file imports across these lines; if it fails, move the
shared thing into `shared/` instead of adding the import. **To work on a department, open only its folder.**

| Department | Folder | May import | Tests |
|---|---|---|---|
| Rules (pure) | `packages/engine/src` | nothing | `packages/engine/test` |
| Messages, settings, avatars, timing `T`/`showMs` | `packages/protocol/src` | engine, zod | – |
| Game server | `apps/server/src` (`room.ts` pure, `index.ts` Durable Object) | engine, protocol | `apps/server/test` |
| Network | `client/src/net` | nothing | – |
| State (store + stage) | `client/src/state` | net, shared | – |
| Choreography (event → timed steps) | `client/src/director` | state, audio, shared | `director.test.ts` |
| Motion maths (springs, tweens; no React) | `client/src/anim` | nothing | `mascotMotion.test.ts` |
| Table geometry + camera fit (no React) | `client/src/layout` | nothing | `layout.test.ts`, `framing.test.ts` |
| 3D visuals (reads the stage) | `client/src/scene` | state, audio, shared, anim, layout | – |
| HUD (DOM UI, sends actions) | `client/src/hud` | state, audio, shared, layout | – |
| Lobby (home, creator) | `client/src/lobby` | state, audio, shared, scene | – |
| Sound | `client/src/audio` | nothing | `audio.test.ts` |
| Small shared helpers | `client/src/shared` | nothing | `chips.test.ts` |
| 3D models, sounds from source | `tools/` (see `assets.md`) | – | budget checks in `npm run asset` |
| Browser checks | `e2e/*.mcp.js` | – | – |

- **Only the director writes the stage.** Scene and HUD read it. The engine never knows about animation;
  the server knows only how long a show takes (`showMs` in `protocol/timing.ts`), so it never deals the
  next hand before clients finish showing the last one.
- **Director:** `script.ts` (pure: event → steps), `timing.ts` (re-exports `T`), `sync.ts` (pure: stage from
  the server view), `handTier.ts`, `director.ts` (the runner, the one place that touches the store).
  `director.test.ts` plays random real hands through the script and checks the stage lands on the server's
  stacks, bets and pot, and that `showMs` ≥ the script's pauses. Run it after any director or stage change.

## Code map (client)

| Path (`apps/client/src/`) | What it does |
|---|---|
| `main.tsx` | Wiring and routing: creator → home → table (`?room=CODE`), `?slice` |
| `net/connection.ts` | WebSocket, token per room in localStorage, rejoin with backoff, ping |
| `state/store.ts`, `stage.ts`, `ui.ts` | App state + `onBatch`/`onFx`; what the table shows now; dialogs/panels |
| `anim/motion.ts` | Small tween/spring helpers for per-frame motion |
| `anim/mascotMotion.ts` | Mascot springs, squash, contact kicks, clip blending (pure, tested) |
| `layout/layout.ts` | Table size, seat spots (equal arc length, your seat at the bottom), pot/bet spots, camera home |
| `layout/framing.ts` | Camera fit per screen and seat count; `SAFE` = HUD safe zones (contract with the HUD); `heroLayout()` |
| `scene/Scene.tsx` | Canvas, lights, limited camera (V / double-click resets), post-processing, `?perf` |
| `scene/Label.tsx` | The only way to put HTML on a 3D spot (wraps drei `<Html>`; enforced) |
| `scene/room/` | `Room.tsx` (v1 room), `CasinoRoom.tsx` (baked v4 room, live neon/bulbs), `StaticMerge.tsx` (merge static meshes per material), `Prop.tsx` (built glb + placeholder) |
| `scene/table/` | `Table.tsx`, `Cards.tsx` + `cardAtlas.ts` (one InstancedMesh, canvas atlas), `Chips.tsx` (one InstancedMesh: piles, bets, pots, flights), `HeroHand.tsx` (your cards in their own pass) |
| `scene/characters/` | `Character.tsx` (v1 placeholder, replaced in 4.5), `Mascot.tsx` (v4 mascot: mask tint, merged draw, faces, clips), `Seats.tsx` (characters, badges, timer ring, labels, dealer button) |
| `scene/fx/Fx.tsx` | Chat bubbles, emotes, throwables |
| `scene/slice/Slice.tsx` | The `?slice` vertical slice (plan 1.6; removed in 1.7) |
| `hud/` | Top bar (Seat ▾ menu), action bar, chat + emote dock, host panel + ledger, dialogs, banner, toasts. The bottom strip must fit `SAFE.actionBar` |
| `lobby/` | Home (create/join) and character creator with live preview |
| `audio/` | `sfx.ts` (Howler engine: `play`, mix), `mixer.ts` (pure mix rules), `synth.ts` (fallbacks), `sprite.ts` (generated, don't edit) |
| `shared/` | `format.ts`, `CountUp.tsx`, `emotes.ts`, `nav.ts`, `chips.ts` (exact chip breakdown + side-pot split), `slice.ts` |

Server test harness: `apps/server/test/harness.ts` (a real Room with fake clock/sockets; used by server and client tests).
