# poker_game: Plan (control file)

**The one file that says where the project is.** A new session reads the MARKER, then `git log -5` and
`git status`, then carries on. Open other docs only when the task needs them (see "Docs" in `runbook.md`).
Finished tasks and old session logs are in [archive/history.md](archive/history.md).

---

## ▶ MARKER (update this block whenever anything changes)

| | |
|---|---|
| **Current step** | **Step 1: Table & Visual Overhaul**, S1–S9 done |
| **Current task** | **S10** (perf + look check, then stop for Y11) |
| **State** | Pivot done (S16, decision 52); v5 "Midnight Felt" approved (Y10, decision 53). Seats are nameplate badges only; profile = name + accent colour (hidden random avatar keeps protocol/server unchanged). S1: all scene/CSS colours come from `scene/theme.ts` (v5 palette) and CSS variables, Fredoka + Inter only; S2: the table is built from code (`table/tableGeometry.ts` profiles swept round the layout stadium + shaders in `Table.tsx`), 4 draws, no texture files; S3: Lightformer environment (no HDR file), `scene/backdrop/` gradient + shadow pool + light cone + dust motes + instanced blob shadows, no pendant lamp, no DoF, 39 calls at 8p; S4: new card faces + back in `cardAtlas.ts` (jumbo Fredoka index, glossy pips, crest panels on J/Q/K, brass-haloed aces, navy back with brass lattice + star medallion), 4-colour deck via `useUi().fourColor` / `setFourColor` (saved in `vr:fourColor`; no toggle in the UI yet, that comes with S9/S16); S5: cards are rounded slabs with an ivory edge (`table/cardFeel.ts`), shader gloss sweep on reveal/hover + hover sheen, table art at 0.8 gain (fixes the washed-out board), hero hover = pair lift + per-card lift + pointer tilt + soft shadow (1 extra draw in the hero pass); S6: chips are lathe-turned bevelled clay discs (`table/chipFeel.ts`, pure), shader paints 6 edge spots (continuing over the face rim), a ringed inlay and the value from one 7-cell label atlas per instance (`aDenom`; colours `CHIP_COLORS` + `CHIP_TRIM` in theme.ts), still 1 draw; dealer button is a thick brass-rimmed puck (`puckGeometry`, ivory top with "D", 1 mesh); S7: seat pods in `seats/Seats.tsx` (accent monogram disc = portrait slot, timer ring round the disc, bot tag under it, gold turn glow, folded dim + sink, away greyed disc, gold win flash, "+ Sit here"), pod 120 × ≤ 64 px (`BADGE_HALF.w` 60), felt turn-ring mesh and `GLOW` removed; S8: action bar = depth buttons (`.act` with `--face/--face-lo/--lip`: Fold coral, Check/Call mint, Raise gold, all-in glow; lip compresses on press), keycap hints on the buttons, amounts via `CountUp`, raise row = preset pills (tick sound) + chip-thumb slider (`.slider`, gold fill from `--fill`; the buy-in dialog shares it) + pill input, pre-actions = pill toggles; top bar = 44 px glass strip with chip logo, pill buttons, blinds pill; S9: panel kit in `styles.css` (dark glass, wells, toggle switches, `.btn` depth buttons, `.close-btn`), host rows two-line (no wrap at 1280), ledger net pills + transfer rows, chat names in accent colour, toasts/banner/drawers spring in, banner anchored above the board (`bannerBottom` → `useUi().bannerY`), lobby cards over the same `TableScene` running `idle`, 4-colour toggle on the profile card, drawer ends above the strip under 1384 px, unused CSS removed. 285 tests, typecheck and build pass. Old screenshots deleted (checks regenerate them) |
| **Next action** | On "do S10": `?perf` at 12 seats, dead-code/asset sweep, `shots.mcp.js` full + `multitab.mcp.js`, then stop for Y11 |
| **Waiting on you** | Nothing until S10 (Y11) |
| **Last updated** | 2026-12-22, session 25 (S9) |

**Handoff (read with the marker):**
- Working tree: everything committed except your own deletion of `scripts/run-autopilot.ps1` and your untracked `docs/offload.md` (never commit either).
- Ports: two stray Vite servers may hold 5173/5174 (not ours; don't kill them); a new `npm run dev` then lands on 5175.
- No Playwright MCP tool in this setup: browser checks ran via a scratch Node runner (cached npx Playwright, `executablePath` = installed `ms-playwright/chromium-1248` because the cached versions want newer builds; SwiftShader).

**How far along (2026-12-22, rough):** rules, server, play, host panel, ledger, HUD, sound: done. The look is
being rebuilt as a tabletop game (steps 1–2), then M1 ships (step 3).

---

## Roadmap: 3 steps to M1 (you name the step, Claude does only that step)

| Step | What | Tasks | Needs you | Status |
|---|---|---|---|---|
| **1** | Table & Visual Overhaul | S1–S10 | Y11 look check at S10 | **ready** (Y10 approved) |
| **2** | Juice & Animations | S11–S15 | Y12 feel check | not started |
| **3** | Polish & Deploy M1 | S16–S19 | Y6 fps, Y7 Cloudflare, Y8 real night | not started |

**Step rules**
- External AI offloads (see `docs/offload.md`) are optional drafts only: Claude still verifies layer rules, `director.test.ts`, `npm test`, `npm run typecheck`, required `e2e/*.mcp.js` checks, `credits.md`, and `MARKER` updates.
- Do **only** the step you name. Inside it, go top to bottom through its tasks; don't start the next step.
- If a task inside the step needs you (a "Needs you" item), stop there, say exactly what's needed, and
  write it in the marker.
- If a task is marked with a skill only you can start (e.g. `/poker-audio-mix`), stop before it and ask
  you to type it; then do that task under the skill's rules.
- **A step is done when** all its tasks are ticked, the end-of-phase checks pass ("How much to test":
  full `shots.mcp.js` + `multitab.mcp.js` for visual steps), and everything is committed.
- **Closing a step** (always, before stopping): tick the tasks, set the step's status here, rewrite the
  marker so it names the **next step and its first action**, add a session-log line, update feedback.md
  (what got built), decisions.md (anything decided), runbook.md and CLAUDE.md (if commands, files or
  layers changed), then commit.
- **"Do the next step" in a new session:** read this marker, then `git log -5` and `git status`, then
  start the step it names. Nothing else should be needed.

---

## Needs you (open)

| # | What | Why | Needed by | Status |
|---|---|---|---|---|
| Y11 | Look at the overhauled table (screenshots, then play a hand) | Proves the look before juice is layered on | S10 | later |
| Y12 | Play a few hands and say what feels flat or slow | Feel can't be unit-tested | S15 | later |
| Y6 | Open `?perf` on your laptop with 9–12 players, tell me the fps | The test browser has no GPU | S18 | later |
| Y7 | Cloudflare account + `npx wrangler login` | Free public URL | S18 | later |
| Y8 | Play a real night with friends, tell me what broke or felt off | The real test | S19 | later |

Closed: Y10 approved 2026-12-22 (v5, teal felt, Fredoka + Inter). Y1–Y5, Y9 are in the archive.

---

## Road to the first playable version (M1)

**M1 is done when** a friend group (2–12, usually 7–10) plays a whole cash-game night on a free public URL,
by link, with no bug that stops a hand. It has to be in the v5 tabletop look (art-direction.md); readable and
overlap-free from 1280×720 to 1920×1200; with real sounds and weighty animation; at 60 fps on a mid-range
laptop. All CLAUDE.md non-negotiables hold.

**Status marks:** `[ ]` to do · `[~]` in progress · `[x]` done · `[!]` waiting on you · `[-]` dropped (say why)

**One task = one session.** Each row lists the only files to open (plus this MARKER), what to reuse from
the old version, and the check level ("How much to test"). Say **"do S1"**, **"do S2"**, and so on. Old pieces are
deleted in the task that replaces them, so nothing old is left by S10.

### Step 1: Table & Visual Overhaul (fixes F3, F16)
| # | Task | Open only | Reuse | Remove | Check |
|---|---|---|---|---|---|
| [x] **S1** | **Theme tokens + fonts.** `scene/theme.ts` (art-direction §3 palette, sizes, durations) + matching CSS variables; replace the colour literals in `scene/*` and `styles.css` with the tokens; fonts = Fredoka + Inter | `scene/`, `styles.css`, `main.tsx`, client `package.json` | all components as-is | Fraunces + Bricolage fonts, old brown/plum palette | test + typecheck; one 1280 shot |
| [x] **S2** | **Table.** Rebuild `table/Table.tsx` from `TABLE`: procedural felt shader (grain, lit centre, brass betting line, embossed mark), padded leather tube rail with a stitch line, brushed-brass inner edge; merged into ≤ 4 draws | `scene/table/Table.tsx`, `layout/layout.ts` (read) | `stadiumShape`, ring geometry, `TABLE` sizes | walnut/leather/velvet textures (+ credits rows) | one 1280 shot + `?perf` |
| [x] **S3** | **Light + backdrop + post.** Warm key with soft shadows, fill, rim; Lightformer environment rendered once; gradient backdrop, light cone, dust motes (1 instanced draw); instanced blob shadows under stacks; bloom + vignette + AgX, no DoF | `scene/Scene.tsx`, new `scene/backdrop/` | camera rig, `?perf` meter, framing | HDR file, green pendant lamp, DoF (+ credits row) | one 1280 shot + `?perf` |
| [x] **S4** | **Card art.** New faces in `cardAtlas.ts`: bold rounded indices, big pips, face-card marks, 4-colour option (UI flag); navy + brass back | `scene/table/cardAtlas.ts` | atlas layout, UV mapping | old face/back drawing | 2 shots (board, hero) |
| [x] **S5** | **Card feel.** Edge thickness, gloss sweep, soft shadow; hero hand lift + pointer tilt + hover gloss; readable at 12 seats | `scene/table/Cards.tsx`, `HeroHand.tsx`, `layout/framing.ts` (read) | one InstancedMesh, hero pass, `heroLayout` | – | `framing.test.ts`; hero shots |
| [x] **S6** | **Chips + dealer button.** Bevelled clay chip mesh, edge spots, inlaid value per denomination (v5 colours) in one atlas; brass-rimmed dealer puck | `scene/table/Chips.tsx`, `shared/chips.ts` (read), `seats/Seats.tsx` (DealerButton only) | InstancedMesh, piles/flights logic, `chipBreakdown` | old chip texture | `chips.test.ts`; `sidepots.mcp.js` |
| [x] **S7** | **Seat pods.** Nameplate per §6: accent monogram disc (portrait slot), conic timer ring, turn glow, folded/won/away states, sit-here button; fits `BADGE_HALF` | `scene/seats/Seats.tsx`, badge part of `styles.css` | `TimerRing` timing, `CountUp`, `Label` | old `.badge` styles, turn ring mesh if redundant | `framing.test.ts`; quick shots |
| [x] **S8** | **Action bar.** Chunky depth buttons (Fold/Check-Call/Raise), chip-thumb slider, preset pills, key hints, top bar restyle; fits `SAFE.actionBar` | `hud/ActionBar.tsx`, `hud/Hud.tsx`, their CSS | all send/keyboard logic | old button/slider CSS | quick shots |
| [x] **S9** | **Panels + lobby.** Dark-glass panel kit; chat + emote dock, host panel, ledger, buy-in dialog, banner, toasts, home + profile (live table idling behind). Fix: banner over far-top badges; host rows wrap at 1280 | `hud/Chat.tsx`, `HostPanel.tsx`, `lobby/`, `styles.css` | all panel logic | every unused CSS rule | `hud.mcp.js` |
| [ ] **S10** | **Perf + look check.** Budget §10 at 12 seats (`?perf`), dead-code/asset sweep, `shots.mcp.js` full + `multitab.mcp.js`; stop for **Y11** | `?perf` output, screenshots | – | anything still unused | full checks |

### Step 2: Juice & Animations (all timing goes through the director; `director.test.ts` must stay green)
| # | Task | Open only | Check |
|---|---|---|---|
| [ ] **S11** | **Deal + flip (J.1).** Arc with spin from the dealer spot, stagger; flip squash-snap-overshoot; tweens in `anim/` (pure, tested) | `scene/table/Cards.tsx`, `anim/`, `director/script.ts` (read) | unit tests for curves; 1 short run |
| [ ] **S12** | **Actions (J.2).** Check knock ripple, bet toss + settle, raise slam, fold flick/tumble, each synced to its sound | `Chips.tsx`, `Cards.tsx`, `scene/fx/`, `audio/sfx.ts` (read) | 1 short run |
| [ ] **S13** | **All-in + board drama (J.3, J.4).** Wind-up, stamp, camera push, flare; flop fan, turn pause, slow river + squeeze on big pots | `director/script.ts`, `Scene.tsx` (camera), `scene/fx/` | `director.test.ts`; 1 short run |
| [ ] **S14** | **Showdown (J.5).** Ordered reveals, winning five glow (others dim), rank sting, pot cascade, split crack | `director/`, `Cards.tsx`, `Chips.tsx` | `director.test.ts`; `sidepots.mcp.js` |
| [ ] **S15** | **HUD juice + comfort (J.6, J.7).** Button springs, count-ups, toast/banner springs, your-turn nudge, timer heartbeat; reduced-motion + shake toggles; GC check; stop for **Y12** | `hud/`, `state/ui.ts`, `anim/` | quick shots; `?perf` |

### Step 3: Polish & Deploy M1
| # | Task | Open only | Check |
|---|---|---|---|
| [ ] **S16** | **Loading + hints + accessibility (P.1, P.5).** Prewarm shaders/atlases behind a loading screen; first-time hints; keyboard play, 4-colour default option, contrast | `main.tsx`, `scene/Scene.tsx`, `hud/` | 1 short run |
| [ ] **S17** | **Playwright port (P.3).** `multitab` to `@playwright/test` with screenshot checks | `e2e/` | the new test passes |
| [ ] **S18** | **Perf on your GPU + deploy (P.2, P.4).** Fix anything under 60 fps (Y6); Cloudflare deploy + 3-tab smoke on the live URL (Y7) | `apps/server/wrangler.jsonc`, `?perf` | live smoke |
| [ ] **S19** | **Friends night (P.6).** Your notes (Y8) → feedback.md → fixes. **M1 done** | feedback.md | per fix |

---

## After M1: the road to v1 ("game complete")

Full feature list and game-feel tables are in [design.md](design.md). Tasks get broken down when we get there.

| Milestone | Tasks |
|---|---|
| Social | tank indicator, frantic timer · show cards, rabbit hunt, muck · table toys · spectator view · chat bubbles, emotes, throwables in the v5 style, cooldowns |
| Host powers | straddle · bomb pot · 7-2 bounty · run it twice · last orbit, blinds-up, show-all on all-in, reveal-on-fold · house-rule presets · ledger settlement in fewest payments (engine rules first, with tests) |
| Crew and stats | Crew Durable Object (crew + name + PIN, decision 2) · lifetime stats, profile card · hand history with replay · rivalries · highlights and titles · night recap, awards, cosmetic unlocks (card backs, chip sets, felts) |
| Tournaments | engine: levels, breaks, rebuy/add-on, bust order, payouts (tests first) · schedule editor, Sit & Go · level clock, payout board, results |
| Release | phone layout where it costs desktop nothing · final perf + 12-player soak · final deploy, v1 tag |

**Later, not planned:** voice and video in the seat portrait slots, party-mode modifiers, crew seasons.

---
## How we work (rules for every session)

**A task is done when:**
1. It's checked at the right level (below), and any screenshots taken are **looked at**.
2. `npm test` and `npm run typecheck` pass, including the layer rules and the director-vs-server chip check
   (never weaken them to make a change pass).
3. It's committed with a clear message.
4. This file is updated (task box, marker, session log line); the feedback point is closed if answered;
   a decision is logged in decisions.md if one was made.

**How much to test** (unit tests are cheap, browser runs are slow, so lean on the first):

| Change | Check |
|---|---|
| Rules, server, protocol, maths, docs | `npm test` + typecheck only. **No browser.** |
| Visual, while working | One size (1280×720), one tab, one short run. Write a unit test for anything measurable instead |
| Visual task finished | `shots.mcp.js` with `MODE = 'quick'` (8/12 players × 1280×720 and 1920×1080) |
| Phase or milestone finished | `shots.mcp.js` `MODE = 'full'` (3/8/12 × five sizes) + `multitab.mcp.js` (3 real tabs) |
| Pot or chip layout changed | `sidepots.mcp.js` (one size by default) |
| HUD panels or toasts changed | `hud.mcp.js` (1280×720) |
| Sound engine or files changed | `npm test` (`audio.test.ts`) + `audio.mcp.js`; how it *sounds* needs you |

Get a check script right before running it (read the selectors, dry-run the setup once); never rerun a
browser check that already passed for the same code.

**Order:** top to bottom; if a task is blocked on you, skip to the next unblocked one and say so in the
marker.

**On "stop":** finish the small step (minutes) or revert to the last commit, commit what works, write in
the marker exactly where things stand and the very next action.

**Asking you:** anything only you can decide goes in **Needs you** and in chat. No guessing on
design-changing decisions.


## Session log (newest last; moved to the archive when a step closes)

- **S16, tabletop pivot**: at your request, dropped characters, mascots, the 3D room and Blender (decision 52). Deleted `tools/blender` (audio_prep.py moved to `tools/audio/`), `tools/assets`, all `.glb` models, floor textures, `Character`/`Mascot`/`Room`/`CasinoRoom`/`Chandelier`/`Prop`/`Slice`, `mascotMotion` (+ test), `?slice`, the 3D creator (now `lobby/Profile.tsx`: name + accent colour), `slice.mcp.js`, `assets.md`, v4 refs and slice shots, the asset-pipeline skill, gltf-transform deps. Seats moved to `scene/seats/` (badges only). New roadmap (3 steps) and the v5 "Midnight Felt" proposal (Y10). 217 tests, typecheck, build pass.
- **S16b, plan**: you approved v5 (Y10: teal felt default, Fredoka + Inter). Split steps into session-sized tasks S1–S19 (files to open, reuse, removals, check per task). Old screenshots deleted.
- **S17, S1 done**: `scene/theme.ts` (PALETTE, GLOW, CHIP_COLORS, SUIT_COLORS, FONT, `rgba()`), `styles.css` `:root` generated from it (hex + `-rgb` channels; every literal replaced, old plum/brown/cream vars gone), Fredoka replaces Fraunces (Fraunces + Bricolage packages removed), new `theme.test.ts` (6 tests: CSS ↔ PALETTE in step, no colour literals in `scene/` or CSS, v5 fonts only). One 1280×720 run (profile, home, 6p table): no console errors. 223 tests, typecheck pass.
- **S18, S2 done**: `table/Table.tsx` rebuilt from code: `tableGeometry.ts` sweeps 2D profiles round the `layout.ts` stadium (padded superellipse rail, half-round brass lip, apron; pedestal merged into the base) and `onBeforeCompile` shaders add felt grain + lit centre + brass betting line + embossed wordmark (moved to the near side, clear of the pot label), leather pebble bump + stitch line + fake crown occlusion, brushed-brass streaks. 4 meshes = 4 draws (was 11). Walnut/leather/velvet textures and their credits rows deleted. New `table.test.ts` (5: draw budget, rail bounds, closed seam, face winding vs normals, brass covers the joint); the winding test caught a real bug (inside-out sweep). One 1280 run with `?perf`: no console errors, 50 calls. 228 tests, typecheck, build pass.
- **S19, S3 done**: HDR file (+ credits row), pendant lamp, `GLOW.bulb` and depth of field removed. `Scene.tsx`: same warm key spot (2048 soft PCF, the one shadow caster) + hemisphere fill + cool rim; drei `Environment frames={1}` with 5 Lightformers (top softbox, back rim strip, side fills, brass ring) for reflections. New `scene/backdrop/`: full-screen radial gradient, dark shadow pool on the floor, additive light cone, 140 dust motes (one Points draw, moved in the vertex shader; only a time uniform per frame), instanced blob shadows under stacks, bets and the pot (one draw, follows `useStage`). `backdropMath.ts` is pure and tested (`backdrop.test.ts`, 4: cone shape, motes stay in the cone, blobs only under real piles, cap at 15 seats). One 1280 run with `?perf`: no console errors, 39 calls (was 50), 71k tris, 28 tex. 232 tests, typecheck, build pass.
- **S20, S4 done**: `cardAtlas.ts` faces and back redrawn (same 8×7 atlas and UV mapping): jumbo rounded index + glossy pips, J shield / Q tiara / K crown in brass-framed panels, ace halo clipped to the card (the first draft bled into the next cell), navy back with a brass diamond lattice, double frame and eight-point star. 4-colour option: `suitColor()`, `SUIT_COLORS.blue/green` (new `suitBlue`/`suitGreen` tokens + CSS vars), `useUi` `fourColor` flag saved per device; `Cards`/`HeroHand` swap atlases live (each painted once, cached). New `cardAtlas.test.ts` (3). One 1280 run (6p): atlas dumps, board + hero shots, live 4-colour switch; no console errors. For S5: board cards look washed out under the key light (material/lighting, not the art). 235 tests, typecheck pass.
- **S21, S5 done**: new `table/cardFeel.ts` (pure): rounded slab geometry (face fan, back mirrored like a rotated plane, edge band; `aSide` 1/0/2), `heroHover`/`heroTilt`/`heroLift`. `cardMaterial(map, gain)`: no alphaTest, ivory-edge band colour, per-instance `aSweep` (one-shot glint on reveal, winning hand, hover enter) and `aSheen` (hover sheen that follows the tilt); table cards at 0.8 gain, which fixed the washed-out board. `HeroHand`: hover hit-test at rest with lift slack, pair + card lift (sum ≤ `L.lift`, so framing holds), pointer tilt springs, 4× thicker slab, soft blurred drop shadow (1 instanced draw). New `cards.test.ts` (12: inside the painted card, slab thickness vs stack step, winding vs normals, back uv mirrored, convex outline, hover pick/slack, lift bound, tilt direction). Runs at 1280: 6p and 12p, board/hero/hover crops; no console errors. 247 tests, typecheck pass.
- **S22, S6 done**: new `table/chipFeel.ts` (pure): `chipGeometry` (lathe bevel + band, flat face discs with planar UVs upright to the camera, `aPart`), `puckGeometry` (`PUCK`, 3 material groups), `chipLabel`. `Chips.tsx`: per-instance `aDenom` replaces instanceColor; colour tables as uniforms; 6 edge spots aligned between band and face rim, inlay ring, value from a 7-cell mask atlas (Fredoka, repainted when the font loads), glossier inlay, faint edge ribbing. `CHIP_TRIM` in theme.ts (5k: ink inlay with gold numerals; white chip: blue spots). DealerButton: brass rim/bevel (metal), ivory top with brassLo ring + "D". There was no chip texture file to remove (chips were already procedural). New `chipFeel.test.ts` (6), theme test checks trim contrast. `sidepots.mcp.js` at 1280: Main 32 / Side 18 / Side 52 = 102 (label 128 = pot + 26 live bet), no overlaps, no errors; 3× crops of stacks and puck. 253 tests, typecheck, build pass.
- **S23, S7 done**: Badge rebuilt as a pod (`.badge` class kept for the e2e scripts): `Disc` (accent fill, `monogram()` initials, ink or ivory text by `darkTextOn()` in `shared/format.ts`, bot tag on its bottom edge) with `TimerRing` (same timing) wrapped round it; pill body name/stack/status; states `acting` (pulsing `turn-glow`), `folded` (dim, desaturate, sink), `away` (grey disc), `won` (`win-flash`). Your pod keeps the one-line nameplate. Removed: `TurnMarker` mesh (1 draw), `GLOW`, `SeatSpot.marker`, `win-pop`. `BADGE_HALF.w` 56 → 60 (framing tests pass). Quick shots: 8/12p × 1280/1920 layout ok, no errors. 255 tests, typecheck, build pass.
- **S24, S8 done**: `ActionBar.tsx` markup rebuilt, send/keyboard/pre-action logic untouched (class names the e2e scripts use kept). Depth buttons Fold coral / Check-Call mint / Raise gold per art-direction §6 (lip 4 px that compresses on press, hover lift), keycap hints, `CountUp` amounts; preset pills snap with `tick`; chip-thumb slider with gold fill; pre-actions as pill toggles with a mint check. Top bar restyled (chip logo, room-code pill, pill buttons, blinds pill, pulsing dot when reconnecting). Old `.act`/`.slider`/`.preset`/`.pre-btn`/top bar CSS replaced. Quick shots: 8/12p × 1280/1920 layout ok, no console errors (12p 1280 result banner timed out: a slow 12-way all-in runout under SwiftShader, not the bar). 255 tests, typecheck, build pass.
- **S25, S9 done**: panel kit (dark glass without outline borders, inner ring + top highlight, 18 px; drawer sections as wells; panel checkboxes = toggle switches; selects with a brass chevron; `.btn` = depth button with lip; round `.close-btn`), spring entrances for drawers, modals, toasts (pill with status dot), banner, dock pops. Fixes: banner sat on far-top badges → lower edge anchored above the board (`bannerBottom`, 30 new framing tests: clear of top bar, every badge and the board at 5 sizes × 6 tables); host rows wrapped at 1280 → two lines (name + seat/stack, compact tools, ♛ = make host); drawer overlapped the S8 action bar at 1280 during your turn → ends above the strip under 1384 px; buy-in slider had no gold fill; notice entrance animation dropped its centring. Lobby: home/profile/kicked cards over the one `TableScene` (`idle`: camera sway, no pieces), 4-colour deck toggle on the profile card. Removed unused CSS (`.icon-btn`, `.pot-total`, `--glass-solid`, `slide-in`, old borders). `hud.mcp.js` 1280: all ok, no console errors; lobby/banner/my-turn shots checked. 285 tests, typecheck, build pass.
