# Runbook

How to run, test and find your way around. **Progress lives in [plan.md](plan.md)** (read its MARKER first).

## Docs: which one for which job (open only what the task needs)

| Doc | Open it when |
|---|---|
| `plan.md` | Always first: MARKER, current step, test levels |
| `runbook.md` (this) | Running, testing, browser checks, finding code |
| `art-direction.md` | Visual work (look v5 "Midnight Felt": palette, table, cards, chips, HUD, perf budget) |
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
Open http://localhost:5173, enter your name, **Create a room**, then **Sit here** on a seat. As host,
**Add bot** a few times and **Start game**. Add `&perf` to the URL for fps and draw calls.

To play as several people on one machine, open the room link in different browser profiles or a
private window (each profile = one player; the same profile in two tabs is the same player).

**Live:** https://poker-game.ashwinsup.workers.dev (Cloudflare Workers + Durable Objects, free plan).
Deploy: `npm run build` then `npm run deploy -w @poker/server` (wrangler must be logged in). A deploy
restarts the rooms, so never deploy during a game night. Smoke the live URL with
`BASE_URL=https://poker-game.ashwinsup.workers.dev npm run e2e`.

Tests: `npm run e2e` (browser, ~1 min, see "Browser checks"); `npm test` (about 395 unit tests: engine, server, client; ~5 s), `npm run typecheck`. If every file fails at its first `describe` with "reading 'config'", the shell is in a lowercase `c:\` path (vitest loads twice): run from `C:\...` (PowerShell) instead.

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
2. Run with `browser_run_code_unsafe` and `filename: e2e/<script>`. Without the MCP tool: a small Node
   runner that `eval`s the script's `async (page) => …` with `chromium.launch({ executablePath })` from a cached
   npx Playwright works the same (run from the repo root so paths resolve):
   - `shots.mcp.js`: `MODE = 'quick'` (8/12 players × 1280×720, 1920×1080) or `'full'` (3/8/12 × five
     sizes), into `docs/shots/framing/`. Reports overlaps, timeouts and console errors per shot.
   - `sidepots.mcp.js`: forces side pots with short-stacked bots; checks pills add up and don't overlap,
     and that the banner never sits over your turn. One size by default (`ONLY`).
   - `hud.mcp.js`: host panel, ledger, buy-in dialog, toasts (a guest joins) and 12p bet pills at 1280×720.
     A second player needs a different (hidden) avatar: the server refuses identical ones ("look taken").
   - `audio.mcp.js`: the sound sprite loads after the first click (and nothing else: no loops), no errors, Sound menu, mix kept after reload.
   - Multitab is a real test now: `npm run e2e` (`e2e/multitab.spec.ts`, @playwright/test). 3 players in separate contexts, 2 hands; fails if anyone gets another seat's hole cards mid-hand (read from WebSocket frames), a screenshot at a result looks blank, or the console logs an error. Reuses a dev server on 5173 or starts `npm run dev`; `BASE_URL=http://localhost:5175` for your own pair, `PW_GPU=1` for the real GPU, `PW_CHROMIUM=<chrome.exe>` to pick a browser (default: Playwright's own, else the newest cached `ms-playwright/chromium-*`). Screenshots: `playwright-report/` (git-ignored). Milestones only.
3. **Read the screenshots**, don't only trust the log. Paths must be under the repo; `.playwright-mcp/` is
   git-ignored. Scripts close old contexts at start; several WebGL contexts make the software renderer crawl.
4. **Also run one shot on the real GPU** (launch Chromium with `--use-angle=d3d11 --enable-gpu
   --ignore-gpu-blocklist`): SwiftShader hid a GPU-only black screen (NaN from the rail shader under MSAA,
   smeared by bloom; decision 64). It is much faster too, so timeouts mostly go away.
5. A "timeout" line means no screenshot was taken in time (slow 12-player hands), not a broken layout.
   Layout is measured with the camera at rest (`document.body.dataset.cam === 'home'`): pushes and glides are skipped.
6. **Stale dev servers** (an old `npm run dev` still holding 5173/8787) make the local room storage fail with
   `SQLITE_BUSY`. Don't kill them without asking; run your own pair instead: in `apps/server`
   `npx wrangler dev --port 8788 --persist-to <scratch dir>`, in `apps/client`
   `POKER_SERVER=http://127.0.0.1:8788 npx vite --port 5175 --strictPort`, and set the script's `PORT` to 5175.

## Departments (each folder is one job; change one without touching the others)

`apps/client/test/architecture.test.ts` fails if a file imports across these lines; if it fails, move the
shared thing into `shared/` instead of adding the import. **To work on a department, open only its folder.**

| Department | Folder | May import | Tests |
|---|---|---|---|
| Rules (pure) | `packages/engine/src` | nothing | `packages/engine/test` |
| Messages, settings, avatar (hidden; only `accentColor` shows), timing `T`/`showMs` | `packages/protocol/src` | engine, zod | – |
| Game server | `apps/server/src` (`room.ts` pure, `index.ts` Durable Object) | engine, protocol | `apps/server/test` |
| Network | `client/src/net` | nothing | – |
| State (store + stage) | `client/src/state` | net, shared | – |
| Choreography (event → timed steps) | `client/src/director` | state, audio, shared | `director.test.ts` |
| Motion maths (tweens, easing; no React) | `client/src/anim` | nothing | – |
| Table geometry + camera fit (no React) | `client/src/layout` | nothing | `layout.test.ts`, `framing.test.ts` |
| 3D visuals (reads the stage) | `client/src/scene` | state, audio, shared, anim, layout | – |
| HUD (DOM UI, sends actions) | `client/src/hud` | state, audio, shared, layout | – |
| Lobby (home, profile) | `client/src/lobby` | state, audio, shared | – |
| Sound | `client/src/audio` | nothing | `audio.test.ts` |
| Small shared helpers | `client/src/shared` | nothing | `chips.test.ts` |
| Sound sprite from source | `tools/audio/audio_prep.py` (Blender's `aud` as encoder; header says how) | – | `audio.test.ts` |
| Emote and throw sprite from source | `tools/audio/emote_prep.py` (same way; recordings listed in credits.md) | – | `throws.test.ts` |
| Browser checks | `e2e/*.mcp.js` | – | – |

- **Only the director writes the stage.** Scene and HUD read it. The engine never knows about animation;
  the server knows only how long a show takes (`showMs` in `protocol/timing.ts`), so it never deals the
  next hand before clients finish showing the last one.
- **Director:** `script.ts` (pure: event → steps), `timing.ts` (re-exports `T`), `sync.ts` (pure: stage from
  the server view), `handTier.ts`, `drama.ts` (how hard all-ins and rivers push the camera), `director.ts` (the runner, the one place that touches the store).
  `director.test.ts` plays random real hands through the script and checks the stage lands on the server's
  stacks, bets and pot, and that `showMs` ≥ the script's pauses. Run it after any director or stage change.

## Code map (client)

| Path (`apps/client/src/`) | What it does |
|---|---|
| `main.tsx` | Wiring and routing: profile → home → table (`?room=CODE`) |
| `net/connection.ts` | WebSocket, token per room in localStorage, rejoin with backoff, ping |
| `state/store.ts`, `stage.ts`, `ui.ts` | App state + `onBatch`/`onFx`; what the table shows now; dialogs/panels |
| `anim/motion.ts` | Small tween/spring helpers for per-frame motion |
| `anim/cardMotion.ts` | Deal toss + spin and flip curves (wind-up, snap, overshoot, squash) used by `Mover` |
| `anim/actionMotion.ts` | Chip tumble + settle wobble, felt ripple curve (J.2) |
| `anim/dramaMotion.ts` | Camera push envelope, all-in wind-up, light flare, river peel pose (J.3, J.4), screen shake (`shakeAngles`, J.7) |
| `anim/showdownMotion.ts` | Split-pot crack spring, cascade pile drain (J.5); cascade count/timing in `shared/actionTiming.ts`, rank sting notes in `audio/mixer.ts` |
| `layout/layout.ts` | Table size, seat spots (equal arc length, your seat at the bottom), pot/bet spots, camera home |
| `layout/framing.ts` | Camera fit per screen and seat count; `SAFE` = HUD safe zones (contract with the HUD); `heroLayout()` |
| `scene/Scene.tsx` | Canvas, lights, Lightformer environment (rendered once), limited camera (V / double-click resets), post (bloom, vignette, AgX), `?perf` |
| `scene/Prewarm.tsx` | Compiles shaders + uploads textures behind the loading veil (`main.tsx` `Loading`, `useUi.sceneReady`) |
| `scene/backdrop/` | `Backdrop.tsx` (screen gradient, floor shadow pool, light cone, dust motes; blob shadows under piles) + `backdropMath.ts` (pure, tested) |
| `scene/theme.ts` | Look v5 palette, glow colours, chip/suit colours, fonts, `rgba()`; CSS `:root` mirrors it (`theme.test.ts` enforces it, no literals elsewhere) |
| `scene/Label.tsx` | The only way to put HTML on a 3D spot (wraps drei `<Html>`; enforced) |
| `scene/table/` | `Table.tsx` + `tableGeometry.ts` (swept profiles, 4 draws), `Cards.tsx` + `cardAtlas.ts` + `cardFeel.ts` (one InstancedMesh, canvas atlas; card slab geometry + hero hover maths, pure), `Chips.tsx` + `chipFeel.ts` (one InstancedMesh: piles, bets, pots, flights; bevelled chip + dealer puck geometry, pure; value label atlas), `HeroHand.tsx` (your cards in their own pass: hover lift/tilt/sheen, soft shadow) |
| `scene/seats/Seats.tsx` | Nameplate badges (accent colour, timer ring, status), bet and pot labels, turn marker, dealer button. No bodies |
| `scene/fx/Fx.tsx` | Chat bubbles, emotes, throwables |
| `scene/fx/EmotePop.tsx`, `PlaneStrike.tsx`, `particles.ts` | One emote (move, bits, sound); the plane and its skyline; the 2D particle layer (blast, sparkles, splash, confetti, frost). Drawn art: `shared/EmoteArt.tsx`; sounds: `audio/emoteSfx.ts` |
| `scene/fx/Ripples.tsx` | Felt rings: two per check knock, one brass ring per raise/all-in slam (1 draw, hidden when idle) |
| `scene/fx/Stamp.tsx` | "ALL IN" stamp at the shover's chips when they land (DOM label, CSS `stamp-slam`) |
| `hud/` | Top bar (Seat ▾ menu), action bar, chat + emote dock, host panel + ledger, dialogs, banner, toasts, first-time hints (`Hints.tsx`). The bottom strip must fit `SAFE.actionBar` |
| `lobby/` | Home (create/join) and profile (name + accent colour) |
| `audio/` | `sfx.ts` (Howler engine: `play`, mix), `mixer.ts` (pure mix rules), `synth.ts` (fallbacks), `sprite.ts` (generated, don't edit) |
| `shared/` | `format.ts`, `CountUp.tsx`, `emotes.ts`, `nav.ts`, `chips.ts` (exact chip breakdown + side-pot split), `actionTiming.ts` (chip/fold motion durations + touchdown, read by scene and director), `hudMotion.ts` (timer heartbeat beats, count-up time, J.6), `hints.ts` (which first-time hint to show) |

Server test harness: `apps/server/test/harness.ts` (a real Room with fake clock/sockets; used by server and client tests).
