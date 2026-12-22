# poker_game: Plan (control file)

**The one file that says where the project is.** A new session reads the MARKER, then `git log -5` and
`git status`, then carries on. Open other docs only when the task needs them (see "Docs" in `runbook.md`).
Finished tasks and old session logs are in [archive/history.md](archive/history.md).

---

## ▶ MARKER (update this block whenever anything changes)

| | |
|---|---|
| **Current step** | **Step 1: Table & Visual Overhaul**, not started (waiting on **Y10**: approve the v5 proposal in `art-direction.md`) |
| **Current task** | **T.1 Theme tokens**, once Y10 is approved |
| **State** | Pivot done (S16, decision 52): characters, mascots, 3D room, Blender and `?slice` removed; seats are nameplate badges only; profile = name + accent colour (a hidden random avatar keeps protocol/server unchanged). The game plays as before on the old table look over a plain background. 217 tests, typecheck and build pass |
| **Next action** | When you approve (or redirect) the v5 "Midnight Felt" proposal: apply your changes to `art-direction.md`, mark it final, then start T.1 |
| **Waiting on you** | **Y10** |
| **Last updated** | 2026-12-22, session 16 (tabletop pivot) |

**Handoff (read with the marker):**
- Working tree: everything committed except your own deletion of `scripts/run-autopilot.ps1` and your untracked `docs/offload.md` (never commit either).
- Ports: two stray Vite servers may hold 5173/5174 (not ours; don't kill them); a new `npm run dev` then lands on 5175.
- No Playwright MCP tool in this setup: browser checks ran via a scratch Node runner (cached Playwright + installed Chromium, SwiftShader).

**How far along (2026-12-22, rough):** rules, server, play, host panel, ledger, HUD, sound: done. The look is
being rebuilt as a tabletop game (steps 1–2), then M1 ships (step 3).

---

## Roadmap: 3 steps to M1 (you name the step, Claude does only that step)

| Step | What | Tasks | Needs you | Status |
|---|---|---|---|---|
| **1** | Table & Visual Overhaul | T.1–T.8 | **Y10** before T.1; Y11 look check at T.8 | waiting on Y10 |
| **2** | Juice & Animations | J.1–J.7 | Y12 feel check | not started |
| **3** | Polish & Deploy M1 | P.1–P.6 | Y6 fps, Y7 Cloudflare, Y8 real night | not started |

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
| Y10 | Approve or redirect the v5 "Midnight Felt" proposal (`art-direction.md`) | It decides every visual task | T.1 | **open** |
| Y11 | Look at the overhauled table (screenshots, then play a hand) | Proves the look before juice is layered on | T.8 | later |
| Y12 | Play a few hands and say what feels flat or slow | Feel can't be unit-tested | J.7 | later |
| Y6 | Open `?perf` on your laptop with 9–12 players, tell me the fps | The test browser has no GPU | P.2 | later |
| Y7 | Cloudflare account + `npx wrangler login` | Free public URL | P.4 | later |
| Y8 | Play a real night with friends, tell me what broke or felt off | The real test | P.6 | later |

Closed items (Y1–Y5, Y9) are in the archive.

---

## Road to the first playable version (M1)

**M1 is done when** a friend group (2–12, usually 7–10) plays a whole cash-game night on a free public URL,
by link, with no bug that stops a hand. It has to be in the v5 tabletop look (art-direction.md); readable and
overlap-free from 1280×720 to 1920×1200; with real sounds and weighty animation; at 60 fps on a mid-range
laptop. All CLAUDE.md non-negotiables hold.

**Status marks:** `[ ]` to do · `[~]` in progress · `[x]` done · `[!]` waiting on you · `[-]` dropped (say why)

### Step 1: Table & Visual Overhaul (fixes F3)
- [ ] **T.1 Theme tokens.** `scene/theme.ts` + CSS variables from art-direction §3; move the colour literals in `scene/*` and `styles.css` there; Fredoka + Inter only (drop Fraunces and Bricolage).
- [ ] **T.2 Table.** Rebuild `scene/table/Table.tsx` from `TABLE`: procedural felt shader (grain, lit centre, brass betting line, embossed logo), padded leather tube rail with stitching, brushed-brass inner edge; drop the textures it no longer needs (update credits.md).
- [ ] **T.3 Light and backdrop.** Warm key with soft shadows, fill, rim; Lightformer environment instead of the HDR; dark gradient backdrop, light cone + dust motes; bloom/vignette/AgX, no DoF; instanced blob shadows under stacks.
- [ ] **T.4 Cards.** New face and back art in `cardAtlas.ts` (bold rounded indices, big pips, 4-colour option, navy and brass back), edge thickness, gloss; hero-hand hover lift and tilt.
- [ ] **T.5 Chips.** Chunky bevelled clay chips with edge spots and inlaid values in the v5 denominations, still one InstancedMesh; dealer button puck.
- [ ] **T.6 Seat pods.** Nameplates per §6 (accent monogram disc as the portrait slot, conic timer ring, turn glow, folded/won states), sized to `BADGE_HALF`.
- [ ] **T.7 HUD kit.** Action bar (chunky depth buttons), bet slider with presets, top bar, chat/emote dock, host panel, ledger, dialogs, banners, toasts, home and profile in the §7 style. Also: the result banner covers the two far-top badges for its 3 s; host-panel rows wrap at 1280.
- [ ] **T.8 Perf pass and look check.** Within budget (§10) at 12 seats via `?perf`; `shots.mcp.js` full + `multitab.mcp.js`; stop for **Y11**.

### Step 2: Juice & Animations
- [ ] **J.1 Deal and flip.** Arc with spin from the dealer spot, staggered; flip with squash, snap and overshoot.
- [ ] **J.2 Actions.** Check knock ripple, bet chips toss and settle, raise stack slam, fold flick and tumble; each in sync with its sound.
- [ ] **J.3 All-in.** Wind-up push, stamp, small camera push-in, light flare.
- [ ] **J.4 Board drama.** Flop fan, turn pause, slow river with a squeeze for big pots.
- [ ] **J.5 Showdown.** Reveals in order, winning five glow (others dim), hand-rank sting, pot cascade to the winner, split pots crack apart.
- [ ] **J.6 HUD juice.** Button press springs, count-ups, toast/banner springs, your-turn nudge, timer heartbeat at 5 s.
- [ ] **J.7 Comfort.** Reduced-motion and screen-shake toggles; GC check during animations; stop for **Y12**.

### Step 3: Polish & Deploy M1
- [ ] **P.1** Loading screen (prewarm shaders and atlas), first-time hints.
- [ ] **P.2** Real-GPU perf check (Y6); optimise if under 60 fps.
- [ ] **P.3** Port the multi-tab check to `@playwright/test` in `e2e/` with screenshot checks.
- [ ] **P.4** Deploy to Cloudflare Workers (Y7); smoke test on the live URL with 3 tabs.
- [ ] **P.5** Accessibility basics: keyboard play, 4-colour deck default option, contrast check.
- [ ] **P.6** Friends playtest (Y8) → feedback.md → fixes. **M1 done.**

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
