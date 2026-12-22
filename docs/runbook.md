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

Tests: `npm test` (about 200 unit tests: engine, server, client; ~1 s), `npm run typecheck`.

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
- **Audio:** `tools/blender/audio_prep.py -- <downloads dir> <repo root>` rebuilds `public/assets/sfx/` and
  `src/audio/sprite.ts` from the CC0 sources (its header lists the folder layout; `docs/credits.md` the URLs).
  Uses Blender's `aud`, so no ffmpeg is needed. Add `--factory-startup`.

### Assets (3D models, plan 1.5)
`npm run asset -- <name>` (no name: all) builds one model from `tools/assets/assets.json` into
`apps/client/public/assets/models/<name>.glb`: fetch (Poly Haven API, or a local `file`) into `tools/assets/.cache/`
(gitignored) → licence + `docs/credits.md` check (it stops if the credit line is missing) → Blender
`tools/blender/prep_prop.py` (bake transforms, stand on the floor, centre, scale) → gltf-transform (dedup, prune, weld,
flatten + join, textures resized to `budget.textureSize` as WebP, meshopt) → budget check (tris, materials, texture px).
- **Add an asset:** a credits line first, then an entry: `source`, `license` (CC0 or CC-BY-4.0), `credit` (text that
  appears in the credits line), `use`, `prep` (`ground`, `center`, `scale`, `keep`), `budget`.
- **Names:** lower_snake_case, what it is (`wine_bottles`, `casino_stool`), never the source's id.
- **In the game:** `<Prop name="…" size={[w, h, d]} />` (`scene/Prop.tsx`): meshopt decoder, a placeholder block of
  that size while loading or if it fails. Keep props outside `<StaticMerge>` (it merges once, at mount).
- **Scripted models (look v4):**
  - `mascot` (`tools/blender/mascot.py -- <out> [UAL1 glb] [UAL2 glb]`, `"skinned": true`): a metaball body (one smooth
    skin), the face and chip badge projected onto it as decals, face shape keys, 7 hats, 4 outfits (shells cut by planes,
    each with its own badge), 5 accessories, a hand-written skin, 13 clips. With the two Quaternius UAL glbs (manifest
    args, `${DOWNLOADS}/x_ual1/...`, `x_ual2/...`) idle/talk/nod/no are retargeted; without them they are keyed.
    `MASCOT_DECIMATE` (default 0.32) sets the body density. Every mesh carries COLOR_0 + a `_MASK` (x body, y accent)
    attribute; skinned builds run `prune({ keepAttributes: true })` so `_MASK` survives.
  - `casino_room` (`tools/blender/casino_room.py -- <out> [px] [samples] [plants dir]`): the v4 lounge, baked into two
    textures; neon, sconce shades, slot screens and bulbs stay separate. `ROOM_BLEND=<file> ROOM_STOP=1` saves the
    pre-bake scene and stops (seconds) so it can be rendered from the game camera before a full bake. **Not yet rebuilt
    with the v4 script:** its manifest args still need `"${DOWNLOADS}/plants"` and a plants credit line (plan 1.6d).
  - `casino_stool` (v3; replaced by a pod chair in plan 1.6c). `--reuse` re-optimises the last Blender build without
    rebaking (budget tuning).
  - **Previews:** Claude renders Cycles previews and reads them; scratch helpers (not in the repo): a mascot look script
    (hat/outfit/accessory/clip/frame/shape keys/view/colours), a room camera script (game/close/wide) and a PNG tiler.
- **In the game:** `scene/Mascot.tsx` (one soft-vinyl material per mascot that mixes body/accent by `_mask`; body +
  outfit + hat + accessory merged into one skinned draw, the face separate for its morphs; eased cross-fades; springs from
  `scene/mascotMotion.ts`, pure and tested in `test/mascotMotion.test.ts`; contact kicks per clip in `CONTACTS`, which must
  match the frames in `mascot.py`) and `scene/CasinoRoom.tsx` (neon boosted for bloom, bulb chase shader on UV.x).
- **Downloads:** copies of every source download are kept in `%LOCALAPPDATA%/poker_game/downloads/` (audio packs:
  `casino`, `ui`, `rpg`, `jingles`, the `audio_prep.py` source dir; textures in `tex/`; Quaternius UAL in `x_ual1/`,
  `x_ual2/`; poly.pizza plants (CC0, Isa Lousberg) in `plants/`; Poly Haven HDRI `studio_small_09` in `hdri/`).
- **KTX2:** `--ktx2` uses GPU-compressed textures but needs `ktx` (KTX-Software 4.4+) on PATH; not on winget, so WebP
  is the default (decision 44). `BLENDER=` overrides the Blender path.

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

## How the code is layered (and enforced)

Changing one layer must not break another. `apps/client/test/architecture.test.ts` fails if a file imports
across these lines; if it fails, move the shared thing into `shared/` instead of adding the import.

```
packages/engine     pure rules. Imports nothing.
packages/protocol   messages, settings, avatars, MAX_SEATS, timing (T, showMs). Imports engine + zod only.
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
- **Only the director writes the stage.** Scene and HUD read it. The engine never knows about animation;
  the server knows only how long a show takes (`showMs` in `protocol/timing.ts`), so it never deals the
  next hand before clients finish showing the last one.
- **The director is split so timing can change safely:** `script.ts` (pure: event → steps), the pause
  table `T` (in `protocol/timing.ts`, re-exported by `director/timing.ts`), `sync.ts` (pure: stage from
  the server view), `director.ts` (the runner). `director.test.ts` also checks `showMs` ≥ the script's pauses.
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
| `director/` | `script.ts`, `timing.ts` (re-export), `sync.ts`, `handTier.ts`, `director.ts` (see above) |
| `scene/layout.ts` | Table size, seat spots (equal arc length, your seat at the bottom), camera home |
| `scene/motion.ts` | Small tween/spring helpers for per-frame motion |
| `scene/Cards.tsx`, `cardAtlas.ts` | One InstancedMesh for all cards; canvas atlas; per-instance face + glow |
| `scene/Chips.tsx` | One InstancedMesh for every chip; piles (exact, from `shared/chips.ts`), bets, pot and side-pot piles, chips in flight |
| `scene/Character.tsx` | v1 procedural "Table Folk" (placeholder): moods and idle motion. Replaced by `Mascot.tsx` in plan 4.5 |
| `scene/Mascot.tsx`, `mascotMotion.ts` | The v4 mascot (tint by mask, merged draw, faces, clips) and its springs (pure, tested) |
| `scene/Slice.tsx`, `CasinoRoom.tsx` | The `?slice` vertical slice (plan 1.6, removed in 1.7) and the baked room with live neon and bulbs |
| `scene/Seats.tsx` | Characters, badges (timer ring), bet/pot labels, turn marker, dealer button |
| `scene/Label.tsx` | The only way to put HTML on a 3D spot (wraps drei `<Html>`, avoids its remount race; enforced by `architecture.test.ts`) |
| `scene/Room.tsx`, `Table.tsx`, `StaticMerge.tsx` | Background room and table; static meshes merged per material |
| `scene/Scene.tsx` | Canvas, lights, limited camera (V / double-click resets), post-processing, `?perf` |
| `scene/framing.ts` | Camera fit per screen size and seat count; `SAFE` = the HUD safe zones (contract with the HUD layout). Tested in `test/framing.test.ts` |
| `scene/HeroHand.tsx` | Your two cards in their own pass (drei `<Hud>`): pop, flip, hover lift, glow, fold drop. Size and place from `heroLayout()` in `framing.ts` |
| `scene/Fx.tsx` | Chat bubbles, emotes, throwables |
| `hud/*` | Top bar (with the Seat ▾ menu), action bar, chat + emote dock buttons, host panel + ledger, dialogs, banner, toasts. The bottom strip must fit `SAFE.actionBar` |
| `lobby/*` | Home (create/join) and character creator with live preview |
| `shared/*` | `format.ts` (numbers), `CountUp.tsx`, `emotes.ts` (icons), `nav.ts` (home ↔ room), `chips.ts` (exact chip breakdown and side-pot split, pure, `test/chips.test.ts`) |
| `scene/Prop.tsx` | Draws a built model (`/assets/models/<name>.glb`) with a placeholder on load/failure |
| `audio/sfx.ts` | Sound engine (Howler): `play(name, size)`, `getMix`/`setMix`/`onMix`; one sprite of effects + music cues, loads after the first click |
| `audio/mixer.ts` | Pure mix rules: recipes per sound, `potWeight`, variants, voice caps, saved mix (`test/audio.test.ts`) |
| `audio/synth.ts`, `audio/sprite.ts` | Synth all-in thump + fail-safe for every sound; generated sprite offsets (don't edit) |
| `apps/server/test/harness.ts` | A real Room with fake clock/sockets; used by server and client tests |
| `e2e/multitab.mcp.js` | 3-player browser check for the Playwright MCP (set `PORT` at the top) |
| `e2e/shots.mcp.js` | Screenshot pass, quick (2 sizes) or full (5 sizes); reports overlaps and console errors per shot |
| `e2e/sidepots.mcp.js` | Forces side pots (3 short-stacked bots, raise every turn); checks pill overlap and that pills add up to the pot |

Tests: `npm test` runs engine, server and client tests.
