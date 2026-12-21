# poker_game: Plan (control file)

**The one file that says where the project is.** A new session reads the marker, then `git log -5` and
`git status`, then carries on. Everything else is reference:

| File | What's in it |
|---|---|
| [feedback.md](feedback.md) | Your feedback in your words, mapped to tasks below |
| [decisions.md](decisions.md) | Every design decision, why, and who made it |
| [look-directions.md](look-directions.md) | The brief, references and the three look directions you're choosing from (Y2) |
| [art-direction.md](art-direction.md) | The look that is built today (v1 "Velvet Room", being replaced in 1.4) |
| [design.md](design.md) | Long-form design: game-feel rules, features, host settings, technical plan |
| [runbook.md](runbook.md) | How to run, test, gotchas, layer rules, code map |
| [credits.md](credits.md) | Third-party assets and licences |
| `shots/` | Screenshots: `baseline/` (before), `framing/` (2.1), `looktest/` (A/B/C) |

---

## ▶ MARKER (update this block whenever anything changes)

| | |
|---|---|
| **Current task** | 2.3 Board cards (1.3 still waits on Y2) |
| **State** | 2.1 and 2.2 done and committed; 182 tests and typecheck green. Your cards are drawn in a hero layer (`scene/HeroHand.tsx`, drei `<Hud>`): 20% of screen height (120–210 px), fanned above the bottom strip, pop up on deal, lift on hover, glow at showdown, drop away on fold. Your badge is a nameplate pinned across their bottom. `heroLayout()` in `framing.ts` is the one source for their size and place; `fitTable` keeps badges out of it. `shots.mcp.js`: 30/30 layout ok. Found for 2.5: the result banner can still show on your next turn (`docs/shots/framing/8p-1536x864-hand.jpg`) |
| **Next action** | 2.3: board cards bigger (today ~35 px wide at 720p) with new faces (huge index + suit, readable from the seat), plus a clear winning-five highlight (the current glow tints the whole card yellow; try a rim or lift instead). Board card size feeds `framing.test.ts` card floors |
| **Waiting on you** | **Y2: pick look A, B or C** (or a mix): `?look`, keys 1–3. It unblocks Phases 1.3 → 4 → 5, the longest part of the road to M1 |
| **Last updated** | 2026-12-21, session 5 |

---

## Needs you

| # | What | Why | Needed by | Status |
|---|---|---|---|---|
| Y2 | Pick a look: A Peg & Paint, B Vinyl Club, C Pop-up Board, or a mix (`?look`, keys 1–3) | Locks the style; Phases 4–5 follow it | 1.3 | **open** |
| Y3 | Maybe: download a sound pack by hand if the site blocks automated downloads | CC0 sounds | 3.1 | later |
| Y4 | Listen and say what sounds wrong | I can't hear the game | 3.5 | later |
| Y5 | Maybe: install Blender (free) | Only if the chosen character build needs it (1.3) | 4.4 | later |
| Y6 | Open `?perf` on your laptop with 9–15 players, tell me the fps | The test browser has no GPU | 6.2 | later |
| Y7 | Cloudflare account + `npx wrangler login` | Free public URL | 6.3 | later |
| Y8 | Play a real night with friends, tell me what broke or felt off | The real test | 6.4 | later |

Answered: Y1 (the look you want: tabletop board-game feel, F13).

---

## Road to the first playable version (M1)

**M1 is done when** a friend group (2–15, usually 7–10) plays a whole cash-game night on a free public URL,
by link, with no bug that stops a hand; in the look you picked; readable and overlap-free from 1280×720 to
1920×1200; with real sounds; at 60 fps on a mid-range laptop. All CLAUDE.md non-negotiables hold.

**Already working (S1–S4):** rules engine with side pots, splits, min-raise and button rules (tested);
secure server-side shuffle and hole-card redaction; room server with reconnect and away timer; host panel
and ledger; 3D table, procedural characters, director-driven animation, HUD, lobby, chat, emotes, bots.
You can play full hands locally today. What's left is making it *readable, good-looking, good-sounding and online*.

**Status marks:** `[ ]` to do · `[~]` in progress · `[x]` done · `[!]` waiting on you · `[-]` dropped (say why)

### Phase 0: Housekeeping (done)
- [x] **0.1** plan.md as control file; design, runbook, feedback split out.
- [x] **0.2** vitest 5 upgrade kept (green).
- [x] **0.4** Layer rules enforced by `architecture.test.ts`; director split into script/timing/sync/runner; `director.test.ts` checks animated chips against the server.
- [x] **0.3** Baseline screenshots + findings in `docs/shots/baseline/README.md`.

### Phase 1: Choose the new look (needs you)
- [x] **1.1** Brief and references (in look-directions.md).
- [x] **1.2** Three directions + in-browser look test at `?look` (`apps/client/src/looktest/`, throwaway). I recommend A with B's bold UI shapes.
- [!] **1.3** You pick (Y2), and how characters are built: (a) modelled base character, (b) restyled CC0 kit, (c) better procedural shapes.
- [ ] **1.4** Lock it: rewrite `art-direction.md` as v2, add `docs/ui-kit.md` (components, type, colour, motion) and `docs/audio.md` (sound palette). Delete the look test.

### Phase 2: Readable and smooth (style-agnostic; fixes F1, F2, F4–F7)
- [x] **2.1 Camera framing.** Camera fitted per aspect ratio; HUD safe zones. Fill floors in `framing.test.ts`: ≥ 60% of the width up to 10 seats, ≥ 50% at 15 (decision 35). *Done when:* board readable and no seat cut off at all 2.7 sizes with 3, 8, 15 players.
- [x] **2.2 Hero hand.** Your two cards large in a foreground layer at bottom centre; pop up on deal, lift on hover, never clipped, fold away cleanly. (`scene/HeroHand.tsx`, decision 36.)
- [ ] **2.3 Board cards.** Bigger cards, faces with large indices readable from the seat, clear spacing, winning-hand highlight.
- [ ] **2.4 Exact chips.** Denomination breakdown that adds up exactly (unit-tested); stacks never sink; pot grows as chips arrive; label always matches; side pots as separate stacks.
- [ ] **2.5 Smooth animation.** Also: the result banner (3.2 s) can overlap your next turn; and fix the older console error: drei `<Html>` labels unmounting under React 19 (`removeChild` / "synchronously unmount a root") on page load and on sitting down. Reproduce "too fast and buggy" first, then tune `director/timing.ts` and `scene/motion.ts`: eased, anticipation and settle, no overlap within a seat, catch-up without jumps. *Done when:* 20 hands with bots and 3 tabs show no pops, double-plays or stuck chips.
- [~] **2.6 HUD layout.** Fixed homes on a grid for action bar, chat, emotes, seat controls, top bar. Chat/emotes collapse and never cover buttons or badges. *Done in 2.1:* bottom strip, Seat menu, compact badges, HUD above 3D labels. *Left:* host panel, ledger, dialogs and toasts checked at 720p; top bar at 1280 with long room names.
- [ ] **2.7 Size checks.** Screenshot pass at 1280×720, 1366×768, 1536×864, 1920×1080, 1920×1200 (+ one phone check). Runs after every visual task. (`e2e/shots.mcp.js` already covers most of it.)

### Phase 3: Sound (fixes F8)
- [ ] **3.1** Source CC0 sounds (cards, chips by weight, UI, ambience, layered music loop); log in credits.md (Y3 if blocked).
- [ ] **3.2** Sample engine: variations, random pitch, separate effects/ambience/music buses, no clipping.
- [ ] **3.3** A sound for every event, scaled by pot size.
- [ ] **3.4** Volume sliders and mute, remembered per device.
- [ ] **3.5** Your listening pass (Y4) → fixes.

### Phase 4: Build the new look (after 1.4; fixes F3, F9, F10)
- [ ] **4.1** Move the ~120 colour literals in `scene/*` into one theme file, then lighting, materials and post-processing per v2.
- [ ] **4.2** Table, card faces and back, chips, dealer button and markers.
- [ ] **4.3** Background/environment: depth and soft ambient life, never competing with the table.
- [ ] **4.4** Characters: new base figure, poses per mood (bet, fold, all-in, win, lose, think, away), expressions, idle life. Keep the portrait/webcam slot above each seat.
- [ ] **4.5** UI kit everywhere (CSS variables first): top bar, action bar, slider, badges, chat, emotes, host panel, ledger, dialogs, banners, home, lobby.
- [ ] **4.6** Perf pass on the new look: draw calls, textures, GC.

### Phase 5: Character customization (fixes F11)
- [ ] **5.1** Define the cast's world and a small set where every item belongs (≈6 colours, 6 hats, 6 outfits, 4 face props).
- [ ] **5.2** Creator as an overlay on the table with live preview and random button.
- [ ] **5.3** Migrate saved profiles to the new schema; update protocol schema and tests.
- [ ] **5.4** Leave room for unlockables (tied to stats after M1).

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
| 12 | M7 Release | 12.1 loading screen, onboarding · 12.2 accessibility (reduced motion, four-colour deck, keyboard) · 12.3 phone layout where it costs desktop nothing · 12.4 final perf + 15-player soak · 12.5 final deploy, v1 tag |

**Later, not planned:** voice and video in the portrait slots, party-mode modifiers, crew seasons.

---

## How we work (rules for every session)

**A task is done when:**
1. It works in a real browser: Playwright with several tabs as different players, at the 2.7 sizes, and
   **the screenshots are looked at**.
2. `npm test` and `npm run typecheck` pass, including the layer rules and the director-vs-server chip check
   (never weaken them to make a change pass).
3. It's committed with a clear message.
4. This file is updated (task box, marker, session log line); the feedback point is closed if answered;
   a decision is logged in decisions.md if one was made.

**Order:** top to bottom; if a task is blocked on you, skip to the next unblocked one and say so in the
marker. Phases 2–3 don't depend on the look, so they run while Phase 1 waits.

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
- **S5** (2026-12-21): Docs refresh: plan split into "road to M1" (Phases 0–6, detailed) and "after M1" (Phases 7–12, condensed); look-references.md merged into look-directions.md; runbook and CLAUDE.md map updated. No code changes; 167 tests green.
- **S5, later**: 2.1 done: compact two-row action bar with chat/emote dock buttons in one bottom strip, Seat ▾ menu in the top bar, one-line badges, HUD stacked above 3D labels, throw targets in a grid. `shots.mcp.js` measures overlaps and console errors. 177 tests green; 30/30 shots layout ok. Next: 2.2.
- **S5, later**: 2.2 done: hero hand layer (pop, flip, hover lift, showdown glow, fold drop), nameplate badge, hero zone in the camera fit and in `shots.mcp.js` (auto-rebuy confirmed working). 182 tests green; 30/30 layout ok. Next: 2.3.
