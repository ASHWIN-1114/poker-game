# poker_game: Plan (control file)

**The one file that says where the project is.** A new session reads the marker (it names the current
**step** of the 7-step roadmap below), then `git log -5` and `git status`, then carries on. Everything else is reference:

| File | What's in it |
|---|---|
| [feedback.md](feedback.md) | Your feedback in your words, mapped to tasks below |
| [decisions.md](decisions.md) | Every design decision, why, and who made it |
| [art-direction.md](art-direction.md) | The look: v2 "The Velvet Room, after hours" (draft, proven in the 1.6 vertical slice) |
| [design.md](design.md) | Long-form design: game-feel rules, features, host settings, technical plan |
| [runbook.md](runbook.md) | How to run, test, gotchas, layer rules, code map |
| [credits.md](credits.md) | Third-party assets and licences |
| `shots/` | Screenshots: `baseline/` (before Phase 2), `framing/` (size checks), `hero/` (2.2) |

---

## ▶ MARKER (update this block whenever anything changes)

| | |
|---|---|
| **Current step** | **Step 3** (Phase 1: prove the new look): 1.5 done, **1.6 in progress** (paused at a safe point, on your request) |
| **Current task** | 1.6 Vertical slice at `?slice`: characters half done, slice scene not started |
| **State** | **1.6 so far** (committed, nothing half-edited in the game code): sources found, all CC0. (b) **MPFB** 2.0.18 + MakeHuman system assets (suits, fedoras, hair, skins) installed in a Blender profile at `%LOCALAPPDATA%/poker_game/blender` (outside OneDrive: OneDrive locks the install). `tools/blender/mpfb_character.py` builds a character from a JSON spec (`tools/assets/characters/regular_m1.json`: suit, fedora, shoes, short hair, game_engine rig): works, 40.7k tris (budget 20k). `tools/blender/character_export.py` retargets Quaternius clips by bone direction and keys `bet`/`fold` on top of the seated idle, exports one skinned glb: **seated idle works** (`shots/slice/wip/mpfb-seated-idle.png`); bet/fold rendered but not yet looked at. (a) **Quaternius Universal Base Characters**: free pack has only the muscular "Superhero" bodies, unclothed (`wip/ubc-base.png`); same bone names as the MPFB rig. Downloads live in the session scratchpad (may be gone; re-fetch per runbook "Character sources") |
| **Next action** | Claude, in order: (1) re-fetch sources if the scratchpad is gone (runbook "Character sources"); (2) look at the bet/fold renders and tune `ACTED` in `character_export.py`; (3) push MPFB stylization (head, eyes, hands a bit larger; age ~0.75) and cut tris to ≤20k (body proxy or decimate); (4) candidate (a): UBC with a simple scripted outfit, same clips; (5) wire both into `npm run asset` (character entries), load in three.js (skinned, clips, `scene/Prop`-style fallback); (6) build `?slice` (table + room corner + one seat per candidate), measure draw calls/texture memory, screenshots at 1280×720 and 1920×1080; then stop for **Y9** |
| **Waiting on you** | nothing until the slice is ready (Y9) |
| **Last updated** | 2026-12-21, session 12 (paused in 1.6 on your request) |

---

## Roadmap: 7 steps (you name the step, Claude does only that step)

| Step | What | Tasks | Needs you | Status |
|---|---|---|---|---|
| **1** | Readable and smooth (Phase 2) | 2.1–2.7 | – | **done** (2026-12-21) |
| **2** | Sound (Phase 3) | 3.1–3.5 | Y3 maybe; **you type `/poker-audio-mix` before 3.2**; Y4 listen | **done** (2026-12-21) |
| **3** | Prove the new look (Phase 1): Blender tools, vertical slice, lock | 1.5–1.7 | **Y9 approve the slice** | **in progress** |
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
| Y9 | Look at the vertical slice (`?slice`, screenshots) and approve or redirect | Proves the look in the real engine before the big rebuild | 1.6 | later |

Answered: Y1 (first brief, F13: tabletop; replaced by F14: realistic cozy casino, stylized modelled characters, detailed room). Y2 (budget $0; Claude picks the free source, decision 40).

---

## Road to the first playable version (M1)

**M1 is done when** a friend group (2–12, usually 7–10) plays a whole cash-game night on a free public URL,
by link, with no bug that stops a hand; in the v2 look (a cozy casino card room with modelled, stylized
characters and a complete, detailed room); readable and overlap-free from 1280×720 to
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
- [x] **1.4** Character source (Y2: $0 budget, Claude's pick, decision 40): two free CC0 candidates tested side by side in 1.6: (a) Quaternius Universal Base Characters, restyled; (b) stylized humans from MPFB (MakeHuman for Blender) with its CC0 clothes and hair. Both animated with the Quaternius Universal Animation Library (CC0, one rig, sitting clips). Hats, glasses and other rigid props are modelled by script in Blender. The winner of 1.6 becomes the cast.
- [x] **1.5** Asset tooling: Blender (Y5) driven by scripts in `tools/blender/` (assemble, bake lightmaps, export glTF), a `gltf-transform` optimise step (meshopt + KTX2), folder and naming rules, credits checks. *Done when:* one prop goes from source file to an optimised glTF in the game with one command. Done: `npm run asset -- wine_bottles` (Poly Haven CC0 → Blender `prep_prop.py` → gltf-transform meshopt + WebP → 281 KB, 28.8k tris, ~4.3 MB GPU) and `scene/Prop.tsx` (placeholder if it fails; both checked in the browser, `shots/slice/prop-*.jpg`). WebP not KTX2 by default (decision 44).
- [~] **1.6** Vertical slice at `?slice` (art-direction §10.4): the real table plus the room shell corner (bar shelf, night window, sconce) with baked light; one rigged seat per candidate source from 1.4 playing idle, bet and fold; v2 card faces and clay chips; at 60 fps. Screenshots at 1280×720 and 1920×1080, draw calls and texture memory measured. *Done when:* you approve it (Y9).
- [ ] **1.7** Lock it: art-direction v2 final (updated from the slice), `docs/ui-kit.md` (components, type, colour, motion), `docs/audio.md` (sound palette). Remove `?slice`.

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
- [ ] **4.1 Theme and renderer.** Move the ~120 colour literals in `scene/*` and `styles.css` into `scene/theme.ts` plus CSS variables (art-direction rule 5); lighting per v2 (one shadowed pendant, baked room, cool window rim); post-processing (AgX, bloom on practicals, far-room depth of field).
- [ ] **4.2 Table pieces.** Modelled table (felt crest, stitched rail, walnut edge, brass cup holders, pendant lamp), final card faces and back, clay chips, dealer button and markers.
- [ ] **4.3 Room shell and bake (Ring 3, MVP).** Walls, wainscoting, wallpaper, sconces, tall night window, back-lit bar shelf, framed photos, doorway spill; lightmaps baked in Blender; ships as one compressed glTF.
- [ ] **4.4 Around the table and ambient life.** Ring 2 (MVP): leather club chairs, patterned rug, side tables (Poly Haven CC0, re-lit by the bake). Ambient life (polish, behind a quality toggle that is off by default at 12 seats or on slow laptops): ceiling fan, dust in the lamp cone, rain, neon flicker, bartender loop, piano corner, coat stand. Instancing and LOD to stay in budget.
- [ ] **4.5 Character runtime.** Replace procedural `scene/Character.tsx`: load the base and parts, swap parts on one skeleton, merge into one skinned mesh per player, shared animation clips, painted eye/mouth textures for expressions, blinks and glances at the action. Your seat stays bodyless (the camera sits there). Portrait slot kept. A failed load shows a styled placeholder silhouette, never a broken table (rule 6).
- [ ] **4.6 Acted animation.** Seated clip set: idle variants, think, check knock, bet slide, raise, fold toss, all-in shove, win gather, lose slump, away doze, emote reactions. Blended, and timed by the director so chips and hands line up.
- [ ] **4.7 UI kit everywhere** (CSS variables first): leather and card-stock panels, plaque buttons, brass slider, nameplates; top bar, action bar, chat, emotes, host panel, ledger, dialogs, banners, home, lobby. Also: the result banner covers the two far-top badges for its 3 s (seen in step 1); host-panel player rows wrap at 1280.
- [ ] **4.8 Perf pass** against the v2 budget (≤ 150 draw calls, ≤ 256 MB textures, no GC spikes during animation).

### Phase 5: Character customization (fixes F11)
- [ ] **5.1** The cast's item list from art-direction v2 (hats, outfits, accessories, hair, a few colours each); every item belongs in this room. Logged in decisions.md.
- [ ] **5.2** Creator as an overlay on the table, previewing the real character, with a random button.
- [ ] **5.3** New avatar schema (part ids instead of v1 shape fields); migrate saved profiles to the nearest new parts; protocol schema and tests.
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
