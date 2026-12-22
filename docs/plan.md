# poker_game: Plan (control file)

**The one file that says where the project is.** A new session reads the MARKER, then `git log -5` and
`git status`, then carries on. Open other docs only when the task needs them (see "Docs" in `runbook.md`).
Finished tasks and old session logs are in [archive/history.md](archive/history.md).

---

## ▶ MARKER (update this block whenever anything changes)

| | |
|---|---|
| **Current step** | **Step 3** (Phase 1): rework to look v4 "Jackpot Night", 1.6a, 1.6b, 1.6d done; 1.6c next |
| **Current task** | **1.6c Table + chair v4** (1.6d done); then 1.6e light, 1.6f slice |
| **State** | 1.6a done (UAL 1+2 clips listed; plants downloaded: 3 CC0 poly.pizza glbs by Isa Lousberg in `downloads/plants/`; HDRI). **1.6b done**: new `tools/blender/mascot.py` (metaball bean, no seams; face and chip badge projected onto the surface; 13 clips: idle/talk/nod/no retargeted from UAL, check/bet/raise/all_in/fold/win/lose/think/away keyed; 7 hats, 4 outfits, 5 accessories; ~26k tris visible), built into `public/assets/models/mascot.glb`; new `scene/characters/Mascot.tsx` (one tinted soft-vinyl material via the `_mask` attribute, body+outfit+hat+accessory merged into one draw, springs from pure `anim/mascotMotion.ts` + 9 tests, eased cross-fades, look-at); previews in `docs/shots/slice/v4-wip/`. **1.6d done**: v4 room baked (`casino_room.py`, plants from `${DOWNLOADS}/plants`), simplified at build to 68k tris (manifest `simplify`), 10 draws; `scene/room/Chandelier.tsx` ring chandelier (slice uses `<Lights pendant={false} />`). `?slice` checked at 1280×720 (game + close): v4 room, v4 mascots, but still the v3 table and stools. 226 tests, typecheck pass |
| **Next action** | On "continue": (1) 1.6c: `scene/table/TableV4.tsx` (racetrack table in R3F from `TABLE`: tube rail, brass edge, teal cup holders, chip tray, shoe, pedestals) + `casino_chair.py` pod chair drawn instanced; (2) 1.6e lights/LUT/N8AO; (3) 1.6f slice + Y9 |
| **Waiting on you** | Nothing until 1.6f (then Y9 on the v4 slice) |
| **Last updated** | 2026-12-22, session 15 (1.6d done) |


**Handoff (read with the marker):**
- Working tree: everything committed except your own deletion of `scripts/run-autopilot.ps1` (never commit it).
- Ports: two stray Vite servers may hold 5173/5174 (not ours; don't kill them); a new `npm run dev` then lands on 5175.
- `?slice` today shows the **v4 mascots in the v4 room at the v3 table on v3 stools** (table/chair are next).
- No Playwright MCP tool in this setup: browser checks ran via a scratch Node runner (cached Playwright + installed Chromium, SwiftShader).
- Blender previews: render and read them before exporting (runbook "Scripted models"). Full room bake ≈ several minutes.

**How far along (2026-12-22, rough):** rules, server, play, host panel, ledger, HUD, sound: done (steps 1–2). Step 3
about 55% (tools, mascot, room done; table, chair, light, slice to do). Steps 4–7 not started. About 45% of the
way to M1 (the first public version) and about a quarter of the way to v1.

---

## Roadmap: 7 steps (you name the step, Claude does only that step)

| Step | What | Tasks | Needs you | Status |
|---|---|---|---|---|
| **1** | Readable and smooth (Phase 2) | 2.1–2.7 | – | **done** (2026-12-21) |
| **2** | Sound (Phase 3) | 3.1–3.5 | Y3 maybe; **you type `/poker-audio-mix` before 3.2**; Y4 listen | **done** (2026-12-21) |
| **3** | Prove the new look (Phase 1): Blender tools, vertical slice, lock | 1.5–1.7 | **Y9 approve the v4 slice** | **in progress** (rework to v4: 1.6a–1.6f) |
| **4** | Build the room and the cast (Phase 4) | 4.1–4.8 | – | not started |
| **5** | Character customization (Phase 5) | 5.1–5.4 | – | not started |
| **6** | Ship M1 (Phase 6): first public version | 6.1–6.4 | Y6 fps, Y7 Cloudflare, Y8 real night | not started |
| **7** | After M1 to complete v1 (Phases 7–12: juice, social, host, stats, tournaments, release) | 32 tasks | per task | not started (split into sub-steps when we get there) |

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
| Y6 | Open `?perf` on your laptop with 9–12 players, tell me the fps | The test browser has no GPU | 6.2 | later |
| Y7 | Cloudflare account + `npx wrangler login` | Free public URL | 6.3 | later |
| Y8 | Play a real night with friends, tell me what broke or felt off | The real test | 6.4 | later |
| Y9 | Look at the vertical slice (`?slice`, screenshots) and approve or redirect | Proves the look in the real engine before the big rebuild | 1.6f | v2 and v3 redirected; **again at 1.6f (v4)** |

Closed items (Y1–Y5) are in the archive.

---

## Road to the first playable version (M1)

**M1 is done when** a friend group (2–12, usually 7–10) plays a whole cash-game night on a free public URL,
by link, with no bug that stops a hand; in the v4 look ("Jackpot Night": a smooth, softly lit indigo-and-brass casino lounge with
customised bean mascots, matching your reference boards); readable and overlap-free from 1280×720 to
1920×1200; with real sounds; at 60 fps on a mid-range laptop. All CLAUDE.md non-negotiables hold.

**Done so far:** Phases 0, 2, 3 and tasks 1.1–1.6b (details in the archive). Rules, server, HUD, lobby,
chat, bots, host panel, ledger, sound all work; you can play full hands locally.

**Status marks:** `[ ]` to do · `[~]` in progress · `[x]` done · `[!]` waiting on you · `[-]` dropped (say why)

### Phase 1: Prove the new look (needs you)
- [~] **1.6** Vertical slice at `?slice`. *v2 rejected* (realistic). *v3 built and redirected* (Y9, 2026-12-22: "Roblox-like"; needs the polish of your boards; 96–110 draw calls, ~280k tris, ~114 MB textures). Rebuilt for v4 in 1.6a–1.6f below. *Done when:* you approve the v4 slice (Y9).
- [ ] **1.6c Table and chair.** Racetrack table (two half-round ends, indigo padded rail with brass edge, deep-teal felt with line art, teal-lit cup holders, chip tray, card shoe, two brass pedestals), modelled by script and used by the slice in place of the current table; rounded pod casino chair (`casino_chair.py`, replaces `casino_stool.py`); chunky bevelled chips and indigo card back in palette colours (slice only; the game switches in 4.2).
- [x] **1.6d Room v4** (`casino_room.py` rebuilt, art-direction §5): indigo walls with brass deco panels and sconces, neon POKER sign with bulb ring over a curved bar, slot rows on both sides with lit toppers and glowing screens, brass lattice dividers, plum booths, plants (1.6a), cove-lit ceiling edge, round brass chandelier, plum swirl carpet; every hard edge bevelled; baked with high samples + denoise + AO into ≤ 3 textures; renders from the game camera compared to the reference. *Done S15: baked 2048 px / 96 samples (~19 min), simplified at build 167k → 68k tris, ring chandelier in R3F (decision 51); checked in the browser, game and close views at 1280×720.*
- [ ] **1.6e Light and colour grade** (art-direction §3): HDRI fill (`studio_small_09`, warmed), one soft key shadow from the chandelier (PCSS or VSM), N8AO contact AO, teal rim on mascots, bloom only on emissives, a 3D LUT built from the reference palette, palette tokens in one place for the slice. Measure draw calls, textures and the cost of AO and soft shadows; keep within the §11 budget (AO behind the quality toggle if it costs too much).
- [ ] **1.6f Slice v4 and Y9.** `?slice` shows the v4 table, chairs, room and five mascots (different colours, shapes, hats, outfits, accessories) cycling every clip with springs and faces; close view of one mascot; screenshots at 1280×720 and 1920×1080 placed next to the reference and compared (smoothness, softness, palette) and fixed until they match; numbers measured; `npm test`, typecheck, build pass; committed. Stop for **Y9**.
- [ ] **1.7** Lock it: art-direction v4 final (updated from the slice), `docs/ui-kit.md` (components, type, colour, motion), `docs/audio.md` (sound palette). Remove `?slice`.

### Phase 4: Build the room and the cast (after 1.7; fixes F3, F9, F10)
- [ ] **4.1 Theme and renderer.** Move the ~120 colour literals in `scene/*` and `styles.css` into `scene/theme.ts` plus CSS variables (art-direction rule 5); lighting per v4 (baked room, HDRI fill, one soft chandelier key, N8AO, rim light; Neutral tone mapping + the palette LUT); bloom on emissives, far-room depth of field.
- [ ] **4.2 Table pieces.** The 1.6c racetrack table, chips, card back and dealer button into the game for every seat count (2–12), replacing the current table and pendant lamp.
- [ ] **4.3 Room and bake (Ring 3, MVP).** Grow `casino_room.py` from the slice into the full room for every seat count (also the near side, kept low so the camera sees over it); slot screens with readable reels; ships baked (2 textures) with live neon and bulbs.
- [ ] **4.4 Around the table and ambient life.** Ring 2 (MVP): a pod chair per seat (1.6c), the carpet. Ambient life (polish, behind a quality toggle that is off by default at 12 seats or on slow laptops): spinning slot reels, a bartender mascot, sparkles on wins, confetti on big pots, neon flicker on cue.
- [ ] **4.5 Mascot runtime.** Replace procedural `scene/characters/Character.tsx` with the v4 `scene/characters/Mascot.tsx` in the game: the player's look from their profile, one mascot per seat, shared clips and springs, faces per action and director event, look-at the active seat; mascot colours in `theme.ts`.
- [ ] **4.6 Acted animation.** Emote reactions and any clip 1.6b left out; every clip timed by the director so chips and hands line up.
- [ ] **4.7 UI kit everywhere** (CSS variables first): plum-glass and card-stock panels, chunky press buttons, gold slider, mascot-coloured nameplates; top bar, action bar, chat, emotes, host panel, ledger, dialogs, banners, home, lobby. Also: the result banner covers the two far-top badges for its 3 s (seen in step 1); host-panel player rows wrap at 1280.
- [ ] **4.8 Perf pass** against the v4 budget (art-direction §11) (≤ 150 draw calls at 12 seats, ≤ 256 MB textures, no GC spikes during animation).

### Phase 5: Character customization (fixes F11)
- [ ] **5.1** The mascot's item list (art-direction v4 §6.3: body and accent colours, shapes, hats, outfits, accessories, later eye and mouth styles); everything fits the casino. Logged in decisions.md.
- [ ] **5.2** Creator as an overlay on the table, previewing the real character, with a random button.
- [ ] **5.3** New avatar schema (mascot look: colours, shape, hat, outfit, accessory instead of v1 shape fields); migrate saved profiles to the nearest new look; protocol schema and tests.
- [ ] **5.4** Leave room for unlockable items (tied to stats after M1).

### Phase 6: Ship M1
- [ ] **6.1** Port the multi-tab check to `@playwright/test` in `e2e/` with screenshot checks.
- [ ] **6.2** Real-GPU perf check (Y6); optimise if under 60 fps.
- [ ] **6.3** Deploy to Cloudflare Workers (Y7); smoke test on the live URL with 3 tabs.
- [ ] **6.4** Friends playtest (Y8) → feedback.md → fixes. **M1 done.**

---

## After M1: the road to v1 ("game complete")

**v1 adds** moments worth watching, host house rules, crew identity and stats, tournaments, and release polish.
Full feature list and game-feel tables are in [design.md](design.md) §1, §3, §4. Tasks get broken down when we get there.

| Phase | Milestone | Tasks |
|---|---|---|
| 7 | M2 Juice | 7.1 deal arc and flip · 7.2 bet/raise/check feel · 7.3 all-in wind-up, stamp, camera push · 7.4 flop fan, turn pause, slow river and squeeze · 7.5 showdown reveals, winning five glow, rank stings, pot cascade, split crack · 7.6 bad beat and bust-out, camera nudges, shake/reduced-motion toggles |
| 8 | M3 Social | 8.1 tank indicator, frantic timer · 8.2 show cards, rabbit hunt, muck · 8.3 table toys · 8.4 spectator view · 8.5 chat bubbles, emotes, throwables in the new style, cooldowns |
| 9 | M4 Host powers | 9.1 straddle · 9.2 bomb pot · 9.3 7-2 bounty · 9.4 run it twice · 9.5 last orbit, blinds-up, show-all on all-in, reveal-on-fold · 9.6 house-rule presets · 9.7 ledger settlement in fewest payments (engine rules first, with tests) |
| 10 | M5 Crew and stats | 10.1 Crew Durable Object (crew + name + PIN, decision 2) · 10.2 lifetime stats, profile card · 10.3 hand history with replay · 10.4 rivalries, nemesis · 10.5 highlights and titles · 10.6 night recap, awards, cosmetic unlocks |
| 11 | M6 Tournaments | 11.1 engine: levels, breaks, rebuy/add-on, bust order, payouts (tests first) · 11.2 schedule editor, presets, Sit & Go auto-start · 11.3 level clock, payout board, results |
| 12 | M7 Release | 12.1 loading screen, onboarding · 12.2 accessibility (reduced motion, four-colour deck, keyboard) · 12.3 phone layout where it costs desktop nothing (step 1 check at 390×844: page 733 px wide, table cut off, seats under the welcome panel, top-bar buttons off screen) · 12.4 final perf + 12-player soak · 12.5 final deploy, v1 tag |

**Later, not planned:** voice and video in the portrait slots, party-mode modifiers, crew seasons.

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
marker. Phases 2–3 don't depend on the look, so they run while Phase 1 waits for you.

**On "stop":** finish the small step (minutes) or revert to the last commit, commit what works, write in
the marker exactly where things stand and the very next action.

**Asking you:** anything only you can decide goes in **Needs you** and in chat. No guessing on
design-changing decisions.


## Session log (newest last; moved to the archive when a step closes)

- **S13, v4 planned**: you redirected the v3 slice (Y9: "Roblox-like") with two reference boards and asked for their vibe and polish, party-game animation polish, soft smooth light and one matching palette; you picked the Jackpot Night palette. Researched sources (Quaternius UAL 1+2 CC0 already downloaded; Poly Haven HDRI `studio_small_09` downloaded; poly.pizza CC0 plants found; no free CC0 stylized slots, chairs or poker tables, so those are modelled by script; N8AO + soft shadows for contact light). Wrote art-direction v4 (draft), decision 47, references in `docs/refs/`, Phase 1 tasks 1.6a–1.6f; Phase 4/5 tasks updated to v4. No code changed.
- **S13, v4 build (paused)**: 1.6a (UAL clip list, 3 CC0 plants, HDRI) and 1.6b (metaball bean mascot with projected face and badge, outfits, 13 clips with 4 retargeted from UAL, `Mascot.tsx` with mask tint, one merged draw, springs in tested `mascotMotion.ts`) done; asset build keeps custom attributes for skinned models. 1.6d room script rewritten and previewed (plants, light and carpet tuned), not baked. Stopped at your request; 225 tests and typecheck pass; no browser check yet.
- **S14, cleanup (between 1.6d steps)**: at your request, files split by department: `scene/` into `room/`, `table/`, `characters/`, `fx/`, `slice/`; pure motion maths to `anim/`, table geometry and camera fit to `layout/` (new layer rules + a no-React test in `architecture.test.ts`). Docs trimmed for tokens: CLAUDE.md 6.8 → ~3 KB, plan.md 32 → ~18 KB (finished tasks and old logs in `archive/history.md`), asset pipeline moved to `assets.md`, runbook has a "which doc for which job" table and a department map (decision 50). No game behaviour changed; 226 tests, typecheck, build pass.
- **S15, 1.6d done**: room baked with plants (~19 min), over budget at 167k tris, so the asset build gained an optional meshopt `simplify` step (→ 68k, no visible change); the v3 green pendant hid the back seat, so a v4 brass ring chandelier in R3F replaces it in the slice (decision 51). Checked in the browser (1280×720, game + close). 226 tests, typecheck pass.
