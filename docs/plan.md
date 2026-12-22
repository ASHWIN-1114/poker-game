# poker_game: Plan (control file)

**The one file that says where the project is.** A new session reads the marker (it names the current
**step** of the 7-step roadmap below), then `git log -5` and `git status`, then carries on. Everything else is reference:

| File | What's in it |
|---|---|
| [feedback.md](feedback.md) | Your feedback in your words, mapped to tasks below |
| [decisions.md](decisions.md) | Every design decision, why, and who made it |
| [art-direction.md](art-direction.md) | The look: v4 "Jackpot Night" (draft, from your reference boards in `refs/`; proven in the 1.6 slice) |
| [design.md](design.md) | Long-form design: game-feel rules, features, host settings, technical plan |
| [runbook.md](runbook.md) | How to run, test, gotchas, layer rules, code map |
| [credits.md](credits.md) | Third-party assets and licences |
| `shots/` | Screenshots: `baseline/` (before Phase 2), `framing/` (size checks), `hero/` (2.2) |

---

## ▶ MARKER (update this block whenever anything changes)

| | |
|---|---|
| **Current step** | **Step 3** (Phase 1): rework to look v4 "Jackpot Night", **paused at a safe point inside 1.6d** (you asked to stop) |
| **Current task** | **1.6d Room v4**: script written and previewed (not baked yet); then 1.6c table + chair, 1.6e light, 1.6f slice |
| **State** | 1.6a done (UAL 1+2 clips listed; plants downloaded: 3 CC0 poly.pizza glbs by Isa Lousberg in `downloads/plants/`; HDRI). **1.6b done**: new `tools/blender/mascot.py` (metaball bean, no seams; face and chip badge projected onto the surface; 13 clips: idle/talk/nod/no retargeted from UAL, check/bet/raise/all_in/fold/win/lose/think/away keyed; 7 hats, 4 outfits, 5 accessories; ~26k tris visible), built into `public/assets/models/mascot.glb`; new `scene/Mascot.tsx` (one tinted soft-vinyl material via the `_mask` attribute, body+outfit+hat+accessory merged into one draw, springs from pure `scene/mascotMotion.ts` + 9 tests, eased cross-fades, look-at); previews in `docs/shots/slice/v4-wip/`. **1.6d in progress**: `tools/blender/casino_room.py` rewritten for v4 (indigo walls, brass panels and sconces, curved bar under a neon POKER sign, lattice dividers, booths, slot rows, plants, plum carpet); pre-bake preview looked at and tuned; **not baked or exported yet**, so `public/assets/models/casino_room.glb` is still the v3 room. Not checked in the browser yet. 225 tests, typecheck pass |
| **Next action** | On "continue": (1) bake the room: `npm run asset -- casino_room` after setting its manifest args to `["2048","96","${DOWNLOADS}/plants"]` and adding the plants credit; look at it from the game and close cameras; (2) 1.6c: `scene/TableV4.tsx` (racetrack table in R3F from `TABLE`: tube rail, brass edge, teal cup holders, chip tray, shoe, pedestals) + `casino_chair.py` pod chair drawn instanced; (3) 1.6e lights/LUT/N8AO; (4) 1.6f slice + Y9 |
| **Waiting on you** | Nothing until 1.6f (then Y9 on the v4 slice) |
| **Last updated** | 2026-12-22, session 13 (stopped at your request mid 1.6d) |


**Handoff (read with the marker):**
- Working tree: everything committed except your own deletion of `scripts/run-autopilot.ps1` (never commit it).
- Ports: two stray Vite servers may hold 5173/5174 (not ours; don't kill them); a new `npm run dev` then lands on 5175.
- `?slice` today shows the **v4 mascots in the v3 room on v3 stools** (room bake and table/chair are next). Not yet
  checked in a browser: do one 1280×720 run of `e2e/slice.mcp.js` once the room is baked (port in the script).
- Blender previews: render and read them before exporting (runbook "Scripted models"). Full room bake ≈ several minutes.

**How far along (2026-12-22, rough):** rules, server, play, host panel, ledger, HUD, sound: done (steps 1–2). Step 3
about 40% (tools, mascot done; room half; table, chair, light, slice to do). Steps 4–7 not started. About 45% of the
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

## Needs you

| # | What | Why | Needed by | Status |
|---|---|---|---|---|
| Y3 | Maybe: download a sound pack by hand if the site blocks automated downloads | CC0 sounds | 3.1 | later |
| Y4 | Listen and say what sounds wrong | I can't hear the game | 3.5 | done for now (you may tune later) |
| Y5 | Blender installed by Claude via winget (5.3.1) | Room assembly, light baking and character prep run as Blender scripts | 1.5 | done |
| Y6 | Open `?perf` on your laptop with 9–12 players, tell me the fps | The test browser has no GPU | 6.2 | later |
| Y7 | Cloudflare account + `npx wrangler login` | Free public URL | 6.3 | later |
| Y8 | Play a real night with friends, tell me what broke or felt off | The real test | 6.4 | later |
| Y9 | Look at the vertical slice (`?slice`, screenshots) and approve or redirect | Proves the look in the real engine before the big rebuild | 1.6f | v2 and v3 redirected; **again at 1.6f (v4)** |

Answered: Y1 (first brief, F13: tabletop; replaced by F14: realistic cozy casino, stylized modelled characters, detailed room). Y2 (budget $0; Claude picks the free source, decision 40).

---

## Road to the first playable version (M1)

**M1 is done when** a friend group (2–12, usually 7–10) plays a whole cash-game night on a free public URL,
by link, with no bug that stops a hand; in the v4 look ("Jackpot Night": a smooth, softly lit indigo-and-brass casino lounge with
customised bean mascots, matching your reference boards); readable and overlap-free from 1280×720 to
1920×1200; with real sounds; at 60 fps on a mid-range laptop. All CLAUDE.md non-negotiables hold.

**Already working (S1–S4):** rules engine with side pots, splits, min-raise and button rules (tested);
secure server-side shuffle and hole-card redaction; room server with reconnect and away timer; host panel
and ledger; 3D table, director-driven animation, HUD, lobby, chat, emotes, bots; your cards in a hero layer.
Placeholder look: v1 procedural characters and a simple room, both replaced in Phase 4.
You can play full hands locally today. What's left is making it *readable, good-looking, good-sounding and online*.

**Status marks:** `[ ]` to do · `[~]` in progress · `[x]` done · `[!]` waiting on you · `[-]` dropped (say why)

### Phase 0: Housekeeping (done)
- [x] **0.1** plan.md as control file; design, runbook, feedback split out.
- [x] **0.2** vitest 5 upgrade kept (green).
- [x] **0.4** Layer rules enforced by `architecture.test.ts`; director split into script/timing/sync/runner; `director.test.ts` checks animated chips against the server.
- [x] **0.3** Baseline screenshots + findings in `docs/shots/baseline/README.md`.

### Phase 1: Prove the new look (needs you)
- [-] **1.1–1.2** Tabletop brief and the A/B/C look test. Dropped: you rejected all three (F14); code, shots and doc deleted (decision 38).
- [x] **1.3** Art direction v2 drafted from F14: setting, light, palette, room in three rings, "not Roblox" rules, character build, UI materials, sound, perf budget (`art-direction.md`).
- [x] **1.4** Character source (Y2: $0 budget). *Now decision 47:* one original bean mascot modelled and rigged by `tools/blender/mascot.py`, animated with CC0 Quaternius UAL clips retargeted to it plus keyed poker clips and runtime springs; the v2 candidates (Quaternius bodies, MPFB) were rejected.
- [x] **1.5** Asset tooling: Blender (Y5) driven by scripts in `tools/blender/` (assemble, bake lightmaps, export glTF), a `gltf-transform` optimise step (meshopt + KTX2), folder and naming rules, credits checks. *Done when:* one prop goes from source file to an optimised glTF in the game with one command. Done: `npm run asset -- wine_bottles` (Poly Haven CC0 → Blender `prep_prop.py` → gltf-transform meshopt + WebP → 281 KB, 28.8k tris, ~4.3 MB GPU) and `scene/Prop.tsx` (placeholder if it fails; both checked in the browser, `shots/slice/prop-*.jpg`). WebP not KTX2 by default (decision 44).
- [~] **1.6** Vertical slice at `?slice`. *v2 rejected* (realistic). *v3 built and redirected* (Y9, 2026-12-22: "Roblox-like"; needs the polish of your boards; 96–110 draw calls, ~280k tris, ~114 MB textures). Rebuilt for v4 in 1.6a–1.6f below. *Done when:* you approve the v4 slice (Y9).
- [x] **1.6a Sources.** Download and log (credits.md) what fits art-direction v4 §10: poly.pizza "House Plants set" (CC0); CC0 fabric/wood/brass detail textures (Poly Haven / ambientCG); unpack the UAL 1+2 glTFs already in `downloads/` and list the clips we will use (sit idles, talk, cheer, clap, defeated, think, wave, shrug). Search once more for CC0 stylized slot machines, pod chairs, poker tables, chandeliers (poly.pizza, Kenney, Quaternius, Sketchfab CC0 filter); use one only if it can be recoloured to the palette and smoothed to the finish, else it is modelled in 1.6c/1.6d. Downloads into `%LOCALAPPDATA%/poker_game/downloads/` (untrusted, own folder each). *Done when:* the list of sources per asset is in the 1.6a log line and credits.md.
- [x] **1.6b Mascot v4** (`mascot.py` rebuilt, art-direction §6): smooth subdivided bean (level 2 at export, weighted normals, no seams), our own silhouette (lower pear base, mouth + brows, chip badge; checked against Fall Guys / Among Us so it is not a copy); face shape keys + `squint`, `wide`; hats, **outfits** (vest + bow tie, hoodie, cardigan, Hawaiian shirt) and accessories as smooth shells; one vertex-colour mask + 2 tints (≤ 3 draw calls); UAL clips retargeted to the bean rig + keyed `check`, `bet`, `raise`, `all_in`, `fold`, `win`, `lose`, `think`, `away`. Soft-vinyl material in `scene/Mascot.tsx`; runtime springs in pure `scene/mascotMotion.ts` (unit tests: volume-keeping squash, spring settles, no allocation per frame), contact kicks, 0.2–0.35 s eased cross-fades, look-at the active seat. Previews (front, 3/4, face, a contact sheet of every clip) rendered and compared to the reference before export. ≤ 30k tris.
- [ ] **1.6c Table and chair.** Racetrack table (two half-round ends, indigo padded rail with brass edge, deep-teal felt with line art, teal-lit cup holders, chip tray, card shoe, two brass pedestals), modelled by script and used by the slice in place of the current table; rounded pod casino chair (`casino_chair.py`, replaces `casino_stool.py`); chunky bevelled chips and indigo card back in palette colours (slice only; the game switches in 4.2).
- [~] **1.6d Room v4** (`casino_room.py` rebuilt, art-direction §5): indigo walls with brass deco panels and sconces, neon POKER sign with bulb ring over a curved bar, slot rows on both sides with lit toppers and glowing screens, brass lattice dividers, plum booths, plants (1.6a), cove-lit ceiling edge, round brass chandelier, plum swirl carpet; every hard edge bevelled; baked with high samples + denoise + AO into ≤ 3 textures; renders from the game camera compared to the reference.
- [ ] **1.6e Light and colour grade** (art-direction §3): HDRI fill (`studio_small_09`, warmed), one soft key shadow from the chandelier (PCSS or VSM), N8AO contact AO, teal rim on mascots, bloom only on emissives, a 3D LUT built from the reference palette, palette tokens in one place for the slice. Measure draw calls, textures and the cost of AO and soft shadows; keep within the §11 budget (AO behind the quality toggle if it costs too much).
- [ ] **1.6f Slice v4 and Y9.** `?slice` shows the v4 table, chairs, room and five mascots (different colours, shapes, hats, outfits, accessories) cycling every clip with springs and faces; close view of one mascot; screenshots at 1280×720 and 1920×1080 placed next to the reference and compared (smoothness, softness, palette) and fixed until they match; numbers measured; `npm test`, typecheck, build pass; committed. Stop for **Y9**.
- [ ] **1.7** Lock it: art-direction v4 final (updated from the slice), `docs/ui-kit.md` (components, type, colour, motion), `docs/audio.md` (sound palette). Remove `?slice`.

### Phase 2: Readable and smooth (style-agnostic; fixes F1, F2, F4–F7)
- [x] **2.1 Camera framing.** Camera fitted per aspect ratio; HUD safe zones. Fill floors in `framing.test.ts`: ≥ 60% of the width up to 10 seats, ≥ 52% at 12 (decisions 35, 41). *Done when:* board readable and no seat cut off at all 2.7 sizes with 3, 8, 12 players.
- [x] **2.2 Hero hand.** Your two cards large in a foreground layer at bottom centre; pop up on deal, lift on hover, never clipped, fold away cleanly. (`scene/HeroHand.tsx`, decision 36.)
- [x] **2.3 Board cards.** Bigger cards with the v2 faces (large indices on cream stock, wine back with brass crest), readable from the seat, clear spacing, winning-hand highlight (rim + lift).
- [x] **2.4 Exact chips.** Denomination breakdown that adds up exactly (unit-tested); stacks never sink; pot grows as chips arrive; label always matches; side pots as separate stacks.
- [x] **2.5 Smooth animation.** Also: the result banner (3.2 s) can overlap your next turn; and fix the older console error: drei `<Html>` labels unmounting under React 19 (`removeChild` / "synchronously unmount a root") on page load and on sitting down. Reproduce "too fast and buggy" first, then tune `director/timing.ts` and `scene/motion.ts`: eased, anticipation and settle, no overlap within a seat, catch-up without jumps. *Done when:* 20 hands with bots and 3 tabs show no pops, double-plays or stuck chips.
- [x] **2.6 HUD layout.** Fixed homes for action bar, chat, emotes, seat controls, top bar; chat/emotes never cover buttons or badges. 2.1: bottom strip, Seat menu, compact badges, HUD above 3D labels. S8: bet pill clear of the Pot label; top bar never wraps. S11: toasts move left of an open host/ledger panel; "X joined" toasts no longer dropped during busy hands; host panel, ledger, buy-in dialog checked at 1280×720 (`e2e/hud.mcp.js`).
- [x] **2.7 Size checks.** End-of-phase `shots.mcp.js` full pass (all ok), `multitab.mcp.js` (ok), one phone check (broken, logged for 12.3). Found and fixed: your buttons could show before your cards finished dealing at 12 seats (ActionBar now waits for them).

### Phase 3: Sound (fixes F8)
*Skill:* 3.2–3.4 run with **`/poker-audio-mix`**, which only you can start (it's set to `disable-model-invocation`). When a session reaches 3.2, it stops and asks you to type it. 3.1 and 3.5 use no skill.
- [x] **3.1** Source CC0 sounds per the v2 palette. Got: card and chip foley, UI, glass clinks (Kenney), rain (Ylmir), a piano/bass jazz loop (Spring Spring); in credits.md. Not found as CC0: a crowd-murmur bed and separate trio stems (the music gets louder with the pot instead of adding instruments). A murmur bed is a Y3 item if you want one later.
- [x] **3.2** *(`/poker-audio-mix`)* Sample engine: variations, random pitch, separate effects/ambience/music buses, no clipping.
- [x] **3.3** *(`/poker-audio-mix`)* A sound for every event, scaled by pot size.
- [x] **3.4** *(`/poker-audio-mix`)* Volume sliders and mute, remembered per device.
- [x] **3.5** Your listening pass (Y4) → fixes. Round 1 (your notes: the rain sounded like running water, no background music wanted, action sounds not apt, the win not a winner's sound): loops removed, new knock/fold/flip/bet sounds, short music cues and a sax win (decision 43). Round 2: you said it works for now and may tune it later (a new Y4 then).

### Phase 4: Build the room and the cast (after 1.7; fixes F3, F9, F10)
- [ ] **4.1 Theme and renderer.** Move the ~120 colour literals in `scene/*` and `styles.css` into `scene/theme.ts` plus CSS variables (art-direction rule 5); lighting per v4 (baked room, HDRI fill, one soft chandelier key, N8AO, rim light; Neutral tone mapping + the palette LUT); bloom on emissives, far-room depth of field.
- [ ] **4.2 Table pieces.** The 1.6c racetrack table, chips, card back and dealer button into the game for every seat count (2–12), replacing the current table and pendant lamp.
- [ ] **4.3 Room and bake (Ring 3, MVP).** Grow `casino_room.py` from the slice into the full room for every seat count (also the near side, kept low so the camera sees over it); slot screens with readable reels; ships baked (2 textures) with live neon and bulbs.
- [ ] **4.4 Around the table and ambient life.** Ring 2 (MVP): a pod chair per seat (1.6c), the carpet. Ambient life (polish, behind a quality toggle that is off by default at 12 seats or on slow laptops): spinning slot reels, a bartender mascot, sparkles on wins, confetti on big pots, neon flicker on cue.
- [ ] **4.5 Mascot runtime.** Replace procedural `scene/Character.tsx` with the v4 `scene/Mascot.tsx` in the game: the player's look from their profile, one mascot per seat, shared clips and springs, faces per action and director event, look-at the active seat; mascot colours in `theme.ts`.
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

---

## Session log (newest last)

- **S1** (2026-12-20): Interview, design, rules engine (101 tests), protocol, room server (Durable Object).
- **S2** (2026-12-21): Velvet Room client: table, characters, director, HUD, lobby, placeholder sounds. 3-tab check played full hands.
- **S3** (2026-12-21): Your review (feedback.md F1–F13). Plan rewritten as control file. Restructure 0.4 (layer rules, pure director script, rebuy bug fixed). 0.3 baseline shots. 1.1 references and 1.2 three directions with `?look`. Waiting on Y2.
- **S4** (2026-12-21): 2.1 started: pure camera fit (`scene/framing.ts`, 54 tests, 167 total). Good at 1536+; 720p with 9+ seats limited by the action bar. Stopped at your request.
- **S5** (2026-12-21): Docs refresh (road to M1 vs after M1). 2.1 bottom strip, Seat menu, one-line badges; 2.2 hero hand layer; 2.3 bigger board cards. You rejected the three tabletop looks (F14): art direction v2 (cozy casino, modelled stylized characters, complete room); decisions 37–40 ($0, CC0 sources compared in the slice); Blender 5.3.1 installed.
- **S5, end**: 2.4 nearly done (exact `chipBreakdown`, `splitPot`, growing pot, side-pot piles and labels; 194 tests). Stopped at your request before the label-spacing fix. Forced-side-pot check: Playwright MCP `browser_run_code_unsafe`: new context 1366×768, sit, Add bot ×3, Host → `.player-row` inputs Adjust −992/−986/−970 for the bots, Start, loop clicking `.act.raise` (else check/call) and screenshot when `.side-pot-pill` count > 1. Dev servers for checks ran on 8788/5180 (someone else's were on 8787/5173); all stopped.
- **S6**: 2.4 done: side-pot piles spaced by count (`potPileGap`, `potPileColumns`, tested), pills staggered, pot label lifted; new `e2e/sidepots.mcp.js` (re-short-stacks the bots each hand). Full shots pass: layout ok. You asked what the repeated browser runs are: now full passes only at the end of a task.
- **S6, later**: 2.5 done: next deal waits for the client's end-of-hand show (heads-up all-in runout now 11.4 s, was cut at 7.5 s); banner never over your turn (`sidepots.mcp.js` counts it: never); console errors fixed (drei Html remount race). Table cap 15 → 12 at your request (decision 41: 12p fills 62% vs 56% at 1536×864, about the same at 720p). One `npm test` run failed once under load and passed 13 reruns; watch for a flaky timeout in `director.test.ts`. Stopped after 2.5 at your request (finish whole tasks, then stop).
- **S7** (autopilot): 2.6 started: bet-pill/pot-label overlap fix written with a unit test, but the session could not run any shell command (tests, dev server, git), so it is untested and uncommitted. Stopped (STUCK_LOOP); see MARKER Blocker.
- **S8** (autopilot): S7's bet-pill fix tested (203 green) and committed; flaky bots test fixed (40-run probe: bots sometimes bust all but one player by hand 1–22, so `handNo > 10` failed); top bar no-wrap/ellipsis. Browser checks blocked: no Playwright MCP in this session. 2.6 stays `[~]`.
- **S9** (autopilot): still no Playwright MCP tools or `playwright` package (same blocker as S8, second time). No code changed. Stopped (STUCK_LOOP); see MARKER Blocker.
- **S10** (autopilot): still no Playwright MCP tools (third time). `run-autopilot.ps1` passes no MCP config and there's no `.mcp.json`; the exact fix is in MARKER Blocker. No code changed. Stopped (STUCK_LOOP).
- **S11**: You set the 7-step roadmap (plan "Roadmap" + "Step rules"); the autopilot (S8–S10) had stalled without Playwright. Step 1 closed: 2.6 (toasts clear of side panels; join toasts kept in busy hands; `e2e/hud.mcp.js`), 2.7 (full pass, multitab, phone check; buttons now wait for your dealt cards). Next: step 2 (sound).
- **S11, later**: Step 2, 3.1–3.4 under `/poker-audio-mix`: CC0 sounds (one rain loop rejected: it was CC-BY), Blender `aud` audio pipeline (no ffmpeg needed), Howler engine with buses, compressor, caps, jitter, synth fallback; pot-scaled sounds; Sound menu. Waiting on your listening pass (3.5).
- **S12**: 3.5 round 1: you rejected the rain ("water flowing") and background music and asked for apt action sounds and a winner's sound. Removed the loops; composed new sounds from CC0 Kenney RPG Audio and Music Jingles in `audio_prep.py` (picked by measuring attack/decay and pitch contour, since I can't listen); check is now a sampled double knock. Kenney Impact Sounds couldn't be downloaded (JS-only button). Waiting on your second listen.
- **S12, later**: You accepted the sound for now. Step 2 closed. Step 3 started.
- **S12, 1.5**: asset pipeline (`npm run asset`, manifest, Blender `prep_prop.py`, gltf-transform, budget + credits checks, `scene/Prop.tsx`); first prop: Poly Haven wine bottles on the bar.
- **S12, 1.6 (paused)**: got all candidate sources (CC0): Quaternius base characters (via the itch.io free download in the browser; curl keys expire), both Quaternius animation libraries (OpenGameArt), MPFB + MakeHuman assets (files2 mirror; files1 refuses). MPFB character builder and retarget/export scripts work: a suited MPFB man sits with the Quaternius seated idle. One transient `npm test` start-up failure (no tests ran), clean on rerun twice. Paused here at your request.
- **S12, 1.6 (built)**: both characters built by script into skinned glbs (MPFB 17.9k tris, Quaternius 16.0k; 512 px textures), clips retargeted, bet/fold keyed; room corner modelled and baked in Blender (2048 px, one unlit mesh); club chair from Poly Haven; `?slice` scene with stats panel; `e2e/slice.mcp.js` run at 1280×720 and 1920×1080, screenshots looked at (seats face the table, legend correct). 216 tests, typecheck, build pass. Stopped for Y9.
- **S12, 1.6 v3**: you rejected the v2 styles; asked for an Among Us / Fall Guys-style customisable cartoon mascot with a face and a colourful casino with lights. Built `mascot.py` (original pear-bean with chip belt, face shape keys, 7 hats, 4 accessories, 6 clips; previews rendered and looked at; fixed Blender 5 shape keys starting at 1 and hats covering the eyes), `casino_room.py` (baked 2×2048, neon and bulbs live), `casino_stool.py`, `scene/Mascot.tsx`, `scene/CasinoRoom.tsx`, the v3 slice; merged face parts per mascot (154 → 110 draw calls), dimmed the first too-pink bake. Removed the v2 candidates, chair, corner and their scripts. Art direction v3 drafted, CLAUDE.md style line, decision 46. `slice.mcp.js` at both sizes, screenshots looked at; 216 tests, typecheck, build pass. Two stray Vite servers hold ports 5173/5174 (not started this session), so the check ran on 5175. Stopped for Y9.
- **S13, v4 planned**: you redirected the v3 slice (Y9: "Roblox-like") with two reference boards and asked for their vibe and polish, party-game animation polish, soft smooth light and one matching palette; you picked the Jackpot Night palette. Researched sources (Quaternius UAL 1+2 CC0 already downloaded; Poly Haven HDRI `studio_small_09` downloaded; poly.pizza CC0 plants found; no free CC0 stylized slots, chairs or poker tables, so those are modelled by script; N8AO + soft shadows for contact light). Wrote art-direction v4 (draft), decision 47, references in `docs/refs/`, Phase 1 tasks 1.6a–1.6f; Phase 4/5 tasks updated to v4. No code changed.
- **S13, v4 build (paused)**: 1.6a (UAL clip list, 3 CC0 plants, HDRI) and 1.6b (metaball bean mascot with projected face and badge, outfits, 13 clips with 4 retargeted from UAL, `Mascot.tsx` with mask tint, one merged draw, springs in tested `mascotMotion.ts`) done; asset build keeps custom attributes for skinned models. 1.6d room script rewritten and previewed (plants, light and carpet tuned), not baked. Stopped at your request; 225 tests and typecheck pass; no browser check yet.
