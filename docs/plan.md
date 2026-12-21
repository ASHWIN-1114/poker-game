# poker_game: Plan (control file)

**This is the one file that says where the project is.** A new session reads this first, goes to the
marker, and carries on. Everything else is reference:

| File | What's in it |
|---|---|
| [feedback.md](feedback.md) | Your feedback in your words, mapped to tasks below |
| [decisions.md](decisions.md) | Every design decision, why, and who made it |
| [art-direction.md](art-direction.md) | The look. v1 "Velvet Room" is **under review** in Phase 1 |
| [design.md](design.md) | Long-form design: game-feel rules, features, host settings, technical plan |
| [runbook.md](runbook.md) | How to run, test, gotchas, code map |
| [credits.md](credits.md) | Third-party assets and licences |

---

## ▶ MARKER (update this block whenever anything changes)

| | |
|---|---|
| **Current task** | 2.1 Camera framing, in progress (1.3 still waits on Y2) |
| **State** | Stopped cleanly at your request; everything is committed. The camera is now fitted to each screen size (`scene/framing.ts`, 54 tests). Big win at 1536+ wide (1920×1080: table fill 58% → 66–93%, board cards ~56–78 px). **Not done:** at 1280×720 with 9–15 seats the fill is only ~50% (cards ~28 px), because the action bar (3 rows, ~620 px wide) sits where the near badges go. The near-corner badges also collide with the chat and emote panels |
| **Next action** | Finish 2.1 by pulling in part of 2.6: make the action bar compact (one row, Rebuy/Sit out moved into the top bar or a menu) and collapse chat and emotes to corner buttons. Then lower `SAFE.actionBar.height`, raise the fill floor in `framing.test.ts` to ≥ 0.6 at 720p, and re-run `e2e/shots.mcp.js` (it now writes to `docs/shots/framing/`, 3/8/15 players × 5 sizes) |
| **Waiting on you** | **Y2: pick A, B or C** (or a mix), see look-directions.md and `docs/shots/looktest/` |
| **Last updated** | 2026-12-21, session 4 |

---

## How we work (rules for every session)

**Status marks:** `[ ]` to do · `[~]` in progress · `[x]` done · `[!]` blocked, waiting on you · `[-]` dropped (say why)

**A task is done when:**
1. It works in a real browser. Checked with Playwright using several tabs as different players, at the
   laptop sizes in task 2.7, and **the screenshots are looked at**, not just test output.
2. Unit tests and the typecheck pass (`npm test`, `npm run typecheck`). That includes the layer rules and the director-vs-server chip check; don't weaken them to make a change pass.
3. It's committed to git with a clear message.
4. This file is updated: the task's box, the marker, and a line in the session log. Close the
   point in [feedback.md](feedback.md) if this task answers one, and add a decision to
   [decisions.md](decisions.md) if one was made.

**Order:** top to bottom, unless a task is blocked on you. Then skip to the next one that isn't and
say so in the marker. Phase 2 and Phase 3 don't depend on the art style, so they run while Phase 1
waits for your answers. (Work in Phase 2 is about sizes, framing, counts and timing, which carry over to the new look.)

**When you say "stop":** I don't drop work midway. I either finish the small step I'm on (a few
minutes) or put the code back to the last commit. Then I commit what works, and write in the marker exactly
where I stopped, what's half-done and the very next action. Nothing lives only in my head.

**Starting a new session:** "Continue from docs/plan.md." The session reads the marker, `git log -5`
and the current task, checks with `git status` that nothing is left uncommitted, then carries on.

**Asking you:** anything only you can do or decide goes in **Needs you** below, and I ask in chat
too. I don't guess on design-changing decisions (CLAUDE.md).

---

## Needs you

| # | What | Why | Needed by | Status |
|---|---|---|---|---|
| Y1 | Name 2–5 games (any genre) whose look you'd call "an actual game", and say what you like in each: characters, menus, lighting, anything | Sets the target for the new style; I'll turn it into 2–3 concrete directions | 1.1 | answered (F13: tabletop board-game feel, a unique blend) |
| Y2 | Pick one of the 3 directions (A Peg & Paint, B Vinyl Club, C Pop-up Board) or a mix: open `?look`, keys 1–3 | The style gets locked and everything follows it | 1.3 | **open** |
| Y3 | Maybe: download a sound pack by hand, if the site blocks automated downloads | CC0 sounds; I'll try first and give you the exact link if needed | 3.1 | later |
| Y4 | Listen and say what sounds wrong | I can't hear the game | 3.5 | later |
| Y5 | Maybe: install Blender (free) | Only if the chosen character approach needs it (decided in 1.3) | 4.4 | later |
| Y6 | Open `?perf` on your laptop with 9–15 players and tell me the fps | The test browser has no GPU, so its fps means nothing | 6.2 | later |
| Y7 | Cloudflare account + `npx wrangler login` | Deploying to a free URL | 6.3 | later |
| Y8 | Play a real night with friends and tell me what broke or felt off | The real test | 6.4 | later |

---

## Definition of "game complete" (v1)

- A friend group (2–15, usually 7–10) plays a whole cash-game night on a free public URL, by link, with
  no bugs that stop a hand. Tournament night works too.
- It looks like one designed game: characters, table, background, UI and sound all in one style
  you picked. On laptop sizes from 1280×720 to 1920×1200 nothing overlaps, is cut off or is hard to read.
- Your cards are big and clear. The board is readable. Chips show exact amounts. Animations are
  smooth, never glitchy, and slow down at the big moments.
- The host can run a real home game: every setting, presets, house rules, the ledger.
- Coming back next week means something: crew identity, lifetime stats, history, rivalries, highlights.
- 60 fps on a mid-range laptop. All non-negotiables in CLAUDE.md hold.

---

## Phases and tasks

### Phase 0: Housekeeping
- [x] **0.1** Turn plan.md into the control file. Move the long design to design.md, the handoff to runbook.md, add feedback.md.
- [x] **0.2** Check the vitest `^3.2.7 → ^5.1.2` bump in `package.json` (it was uncommitted when this session began). Tests and typecheck were green, so it's kept.
- [x] **0.4** Restructure so changes in one layer can't break another (done before 0.3 at your request). Layers and rules are in runbook.md and enforced by `apps/client/test/architecture.test.ts`. The director is split into a pure script, a timing table, a sync and a runner. `director.test.ts` plays random real hands and checks the animated chips against the server; it found and fixed a rebuy bug. Stale docs and generated leftovers were removed.
- [x] **0.3** Baseline screenshots: 3 and 8 players at 1280×720, 1366×768, 1536×864, 1920×1080 → `docs/shots/baseline/` (taken by `e2e/shots.mcp.js`). Its README lists what they show: the emote bar covers Raise at 720/768p, your cards are hidden or tiny, the board is tiny, a lot of space is wasted, and the pot pile is always small.

### Phase 1: Choose the new look (needs you)
- [x] **1.1** Collect references → [look-references.md](look-references.md): your answer to Y1 (F13: tabletop board-game feel, everything visible, a unique blend, not a copy), plus my own shortlist of stylized, professional games for comparison.
- [x] **1.2** Present 2–3 directions → [look-directions.md](look-directions.md), look test at `?look` (code in `apps/client/src/looktest/`, throwaway), screenshots in `docs/shots/looktest/`. Each has a palette, a character approach (how the characters are built and what they look like), a UI style, a background idea and references, plus a quick in-engine look test you can open in the browser.
- [!] **1.3** You pick (Y2). Choose how characters are built:
  (a) a modelled, rigged base character made for this game, with accessory slots;
  (b) a free CC0 character kit, restyled;
  (c) better procedural shapes and shading. I'll recommend one in 1.2.
- [ ] **1.4** Lock it: rewrite `art-direction.md` (v2), add `docs/ui-kit.md` (UI components, type, colour, motion) and `docs/audio.md` (sound palette).

### Phase 2: Make the table readable and smooth (style-agnostic, fixes F1, F2, F4–F7)
- [~] **2.1 Camera framing.** Fit the camera to the screen's aspect ratio so table, board and seats fill the frame at every laptop size. Define safe zones for HUD panels. *Done when:* board readable and no seat cut off at all 2.7 sizes with 3, 8 and 15 players.
- [ ] **2.2 Hero hand.** Your two cards are drawn large in a foreground layer at the bottom centre. They pop up when dealt, lift on hover, can never be clipped by the table or camera, and fold away cleanly. *Done when:* fully visible at every size and in every hand phase.
- [ ] **2.3 Board cards.** Bigger community cards with redesigned faces (large indices and suits readable from the seat view), clear spacing, and a highlight on cards that make the winning hand.
- [ ] **2.4 Chips are exact.** Bets and pot are built from a denomination breakdown that adds up to the exact amount (unit-tested). Stacks never sink into cards or rail, the pot grows as chips arrive, and the number label always matches. Side pots are shown as separate stacks.
- [ ] **2.5 Smooth animation.** Reproduce the "too fast and buggy" cases first, then fix them. Tune `director/timing.ts` (slower, eased, with anticipation and settle), so the scene tweens in `scene/motion.ts` fit inside the director's pauses. Don't let animations overlap within a seat, and catch up after backlogs without jumps. *Done when:* 20 hands in a row with bots and 3 tabs show no pops, double-plays or stuck chips.
- [ ] **2.6 HUD layout.** Give every panel a fixed home (action bar, chat, emotes, seat controls, top bar) on a layout grid. Emotes and chat collapse and can never cover buttons or seat badges. Badges avoid each other.
- [ ] **2.7 Size checks.** Add a Playwright screenshot pass at 1280×720, 1366×768, 1536×864, 1920×1080, 1920×1200, plus one phone check (only where it costs desktop nothing). It runs after every visual task from now on.

### Phase 3: Sound (fixes F8)
- [ ] **3.1** Source CC0 sounds: cards, chips (several weights), UI, room ambience, a music loop with layers. Try the downloads myself; Y3 if blocked. Log everything in credits.md.
- [ ] **3.2** Sound engine: sample playback with variations and random pitch, separate volumes for effects, ambience and music, no clipping with many sounds at once.
- [ ] **3.3** Give every event a sound (deal, check, bet by size, raise, all-in, fold, street reveals, showdown by hand rank, pot to winner, your turn, timer low). Sounds scale with pot size.
- [ ] **3.4** Settings panel: three volume sliders and mute, remembered per device.
- [ ] **3.5** Your listening pass (Y4) → fixes.

### Phase 4: Build the new look (after 1.4; fixes F3, F9, F10)
- [ ] **4.1** Rendering: lighting, materials, shading model and post-processing per the new art direction. First move the colours scattered through `scene/*` (about 120 literals, mostly in Room and Character) into one theme file, so the restyle happens in one place.
- [ ] **4.2** Table, card faces and back, chips, dealer button and markers in the new style.
- [ ] **4.3** Background and environment rebuilt: depth, soft motion (ambient life), never competing with the table.
- [ ] **4.4** Characters: new base character, poses for every mood (bet, fold, all-in, win, lose, think, away), face expressions, idle life. Keep the portrait/webcam slot above each seat.
- [ ] **4.5** UI kit applied everywhere (start by turning the colours in `styles.css` into CSS variables / design tokens): top bar, action bar, slider, seat badges, chat, emotes, host panel, ledger, dialogs, banners, home and lobby. Custom-designed controls, icons and type, nothing default-looking.
- [ ] **4.6** Perf pass on the new look: draw calls, textures, GC during animations. Keep 60 fps headroom.

### Phase 5: Character customization rework (fixes F11)
- [ ] **5.1** Write the cast's world: who sits at this table. Define a small starting set where every item belongs to it (about 6 body colours, 6 hats, 6 outfits, 4 face props; exact list comes from the art direction). Log it in decisions.md.
- [ ] **5.2** Creator as an overlay on the table (not a separate page), with a live preview, random button and few clear choices.
- [ ] **5.3** Migrate saved profiles to the new schema (old options map to the nearest new ones); update the protocol schema and its tests.
- [ ] **5.4** Leave room for unlockable items later (Phase 10 ties them to stats and achievements).

### Phase 6: Finish M1, a real night on a real URL
- [ ] **6.1** Port the multi-tab browser check to `@playwright/test` in `e2e/` (adds a dev dependency) with screenshot checks.
- [ ] **6.2** Real-GPU perf check (Y6); optimise if under 60 fps.
- [ ] **6.3** Deploy to Cloudflare Workers (Y7); a smoke test on the live URL with 3 tabs.
- [ ] **6.4** Friends playtest (Y8) → feedback.md → fixes.

### Phase 7: M2 juice (moments worth watching). Details in design.md §1 "Feedback for every action"
- [ ] **7.1** Deal: arc, spin, squash on landing, rising pitch. Your cards flip up with a lift.
- [ ] **7.2** Bet, raise and check feel: chip slide, slam on raise, knuckle rap, number pop and count-up.
- [ ] **7.3** All-in: wind-up and shove, "ALL IN" stamp, camera push, music layer.
- [ ] **7.4** Streets: flop fan-and-flip, turn pause, slow river with tension (squeeze when all-in).
- [ ] **7.5** Showdown: reveals in order, the winning five rise and glow, stings by hand rank, pot cascade, split-pot crack.
- [ ] **7.6** Bad-beat and bust-out moments. Camera nudges that always return. Shake and reduced-motion toggles.

### Phase 8: M3 social polish
- [ ] **8.1** Tank indicator (sweat, ticking) and a frantic timer at the end.
- [ ] **8.2** Polish show-cards, rabbit hunt and muck.
- [ ] **8.3** Table toys to poke while waiting.
- [ ] **8.4** Spectator view (host-controlled card visibility) polished.
- [ ] **8.5** Polish chat bubbles, emotes and throwables in the new style; anti-spam cooldowns.

### Phase 9: M4 host powers and ledger (engine rules first, with tests)
- [ ] **9.1** Straddle (UTG, optional Mississippi).
- [ ] **9.2** Bomb pot every N hands.
- [ ] **9.3** 7-2 bounty.
- [ ] **9.4** Run it twice (never / ask / always).
- [ ] **9.5** Last orbit, blinds-up announcement, show-all on all-in, reveal-on-fold.
- [ ] **9.6** House-rule presets (save and load "Friday Night").
- [ ] **9.7** Ledger settlement screen: who pays whom, in the fewest payments.

### Phase 10: M5 crew, stats and memories
- [ ] **10.1** Crew Durable Object: crew + name + 4-digit PIN, remembered per device (decision 2).
- [ ] **10.2** Lifetime stats (hands, VPIP, PFR, wins, biggest pot) and a profile card.
- [ ] **10.3** Hand history with an animated replay.
- [ ] **10.4** Rivalries: head-to-head record when two rivals clash, nemesis tag.
- [ ] **10.5** Auto highlights and titles ("The Rock", "Calling Station").
- [ ] **10.6** End-of-night recap and awards screen. Cosmetic unlocks tied to milestones (from 5.4).

### Phase 11: M6 tournaments
- [ ] **11.1** Engine: blind levels, breaks, rebuy period and add-on, bust order, payouts (tests first).
- [ ] **11.2** Host setup: schedule editor and presets (Turbo SNG, Deep Stack, Home Classic). Sit & Go auto-start.
- [ ] **11.3** Table UI: level clock, next blinds, bounties, payout board, final results screen.

### Phase 12: M7 polish and release
- [ ] **12.1** Loading screen and first-time onboarding (how to join, controls).
- [ ] **12.2** Accessibility: reduced motion, colour-blind four-colour deck, keyboard everything, readable sizes.
- [ ] **12.3** Phone layout where it costs desktop nothing.
- [ ] **12.4** Final perf pass and a 15-player soak test (bots).
- [ ] **12.5** Final deploy, docs refreshed, v1 tagged.

**Later, not planned yet:** voice and video in the portrait slots, party-mode modifiers, crew seasons.

---

## Session log (newest last, one or two lines each)

- **S1** (2026-12-20): Interview, design, rules engine (`packages/engine`, 101 tests), protocol, room server (Durable Object).
- **S2** (2026-12-21): Velvet Room client: table, characters, director, HUD, lobby, placeholder sounds. Three-tab Playwright check played full hands.
- **S3** (2026-12-21): You reviewed it: the look is generic and Roblox-like, cards are hard to read or cut off, timing is buggy, sounds are default (feedback.md). Rewrote this plan as the control file. You described the look: a tabletop board-game feel (F13). Restructure (0.4): layer rules plus a test, the director split into a pure script, client tests (113 total), and a rebuy-stack bug fixed. Docs cleaned (old art options and folder map removed). Browser check with 3 players OK. Waiting for "start".
- **S3, later**: 0.3 done: 16 baseline shots plus findings in `docs/shots/baseline/README.md`; new reusable `e2e/shots.mcp.js`. Next: 1.1.
- **S3, later**: 1.1 (look-references.md) and 1.2 done: three directions plus an in-browser look test (`?look`, keys 1–3) with a hero-card layer preview. I recommend A with B's bold UI shapes. Waiting on Y2.
- **S4** (2026-12-21): 2.1 started: pure camera fit (`scene/framing.ts`, HUD safe zones in `SAFE`, 54 tests, 167 total green). Screenshots in `docs/shots/framing/`. The shots script now covers 15 players and 1920×1200. Good at 1536+ wide; 720p with 9+ seats is limited by the action bar (next: compact bar, collapsed chat/emotes). Stopped at your request.
