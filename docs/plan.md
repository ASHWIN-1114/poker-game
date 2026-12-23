# poker_game: Plan (control file)

**The one file that says where the project is.** A new session reads the MARKER, then `git log -5` and
`git status`, then carries on. Open other docs only when the task needs them (see "Docs" in `runbook.md`).
Finished tasks and old session logs are in [archive/history.md](archive/history.md).

---

## ▶ MARKER (update this block whenever anything changes)

| | |
|---|---|
| **Current step** | **Step 2: Juice & Animations**: all tasks done (S11–S15); Y12 round 1 + 2 notes (F25–F35) built; **waiting on you** to replay before it closes |
| **Current task** | **Y12** round 3: you look at Y12b (spacing, seat flow, shuffle, Deal next hand default, Tucker Poker, game look), then close step 2 |
| **State** | Y12b (decision 76): table higher with a gap over the bottom strip; camera home every hand; "Take a seat" + glowing "Seat N" spots; host Shuffle seats (`shuffleSeats`); `autoNextHand` default off (e2e loops press Deal); renamed Tucker Poker; game-character CSS layer. 389 tests, typecheck pass; real-GPU runs 1280×720 and 1920×1080 (home, welcome, seated, my turn, waiting for Deal, next), no errors. Shots in `docs/shots/y12b/` |
| **Next action** | Your Y12b replay notes → fix; then close step 2: `shots.mcp.js` `MODE = 'full'` + `multitab.mcp.js`, archive the step's session log, marker → **Step 3, S16** |
| **Waiting on you** | **Y12 round 3**: play a few hands: enough room above the buttons? the game look right (more or less)? the name spelled right? |
| **Last updated** | 2026-12-23, session 32 (Y12b) |

**Handoff (read with the marker):**
- Working tree: everything committed except your own deletion of `scripts/run-autopilot.ps1` and your untracked `docs/offload.md` (never commit either).
- Ports: 5173/8787 are free again (the stale 2026-12-22 dev run was stopped in session 31 at your OK); plain `npm run dev` should work. If SQLITE_BUSY comes back, check for a leftover dev run (runbook "Browser checks" step 6).
- No Playwright MCP tool in this setup: browser checks run via a scratch Node runner (see runbook "Browser checks", step 2).

**How far along (2026-12-22, rough):** rules, server, play, host panel, ledger, HUD, sound: done. The look is
being rebuilt as a tabletop game (steps 1–2), then M1 ships (step 3).

---

## Roadmap: 3 steps to M1 (you name the step, Claude does only that step)

| Step | What | Tasks | Needs you | Status |
|---|---|---|---|---|
| **1** | Table & Visual Overhaul | S1–S10 | Y11 look check at S10 | **done**, waiting on Y11 |
| **2** | Juice & Animations | S11–S15 | Y12 feel check | tasks done, waiting on Y12 |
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
| Y11 | Look at the overhauled table (screenshots in `docs/shots/framing/`, then play a hand) | Proves the look before juice is layered on | S10 | **answered 2026-12-23** ("looks good" + F17–F21) |
| Y12 | Play a few hands and say what feels flat or slow | Feel can't be unit-tested | S15 | **open now** |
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
| [x] **S10** | **Perf + look check.** Budget §10 at 12 seats (`?perf`), dead-code/asset sweep, `shots.mcp.js` full + `multitab.mcp.js`; stop for **Y11** | `?perf` output, screenshots | – | anything still unused | full checks |

### Step 2: Juice & Animations (all timing goes through the director; `director.test.ts` must stay green)
| # | Task | Open only | Check |
|---|---|---|---|
| [x] **S11** | **Deal + flip (J.1).** Arc with spin from the dealer spot, stagger; flip squash-snap-overshoot; tweens in `anim/` (pure, tested) | `scene/table/Cards.tsx`, `anim/`, `director/script.ts` (read) | unit tests for curves; 1 short run |
| [x] **S12** | **Actions (J.2).** Check knock ripple, bet toss + settle, raise slam, fold flick/tumble, each synced to its sound | `Chips.tsx`, `Cards.tsx`, `scene/fx/`, `audio/sfx.ts` (read) | 1 short run |
| [x] **S13** | **All-in + board drama (J.3, J.4).** Wind-up, stamp, camera push, flare; flop fan, turn pause, slow river + squeeze on big pots | `director/script.ts`, `Scene.tsx` (camera), `scene/fx/` | `director.test.ts`; 1 short run |
| [x] **S14** | **Showdown (J.5).** Ordered reveals, winning five glow (others dim), rank sting, pot cascade, split crack | `director/`, `Cards.tsx`, `Chips.tsx` | `director.test.ts`; `sidepots.mcp.js` |
| [x] **S15** | **HUD juice + comfort (J.6, J.7).** Button springs, count-ups, toast/banner springs, your-turn nudge, timer heartbeat; reduced-motion + shake toggles; GC check; stop for **Y12** | `hud/`, `state/ui.ts`, `anim/` | quick shots; `?perf` |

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

- Step 1 (S1–S10, sessions 16–26) logs are in [archive/history.md](archive/history.md).
- **S26b, GPU black screen**: your browser showed only the HUD and hero cards. Reproduced on the Intel UHD GPU (headless Chromium with D3D11; SwiftShader never showed it): MSAA + bloom together → black. A float-target scan per object found the leather rail writing NaN (`pow` of a negative `sin` when MSAA shades past the edge; `tBump` `normalize(0)` guarded too). Fixed in `Table.tsx`; real GPU now renders the table at 41 fps (1600×900, headless). Runbook: one real-GPU shot per visual check. 286 tests, typecheck pass.
- **S26c, S10b (your Y11 notes F17–F21)**: raise box (text input, − / +, Enter raises; decision 67); even seat spacing (`seatTs` + 5 tests, camera frames seated seats only; decision 65); end of hand: automatic rest of the board + every hand turned up with its name (`showAllHands` host switch, default on; `runout` street flag + slow flips; folded hands back face up; `shortHand` pod names + test; decision 66). New engine, server (fold-out reveal, switch off) tests. Real-GPU checks: 6p scenario (spacing, typing 150, fold → board + all hands), `shots.mcp.js` quick 4/4 ok. 295 tests, typecheck pass.
- **S26d, S10c (your notes F22–F24)**: ⓘ explanations on every host control (hover/focus/tap); settings regrouped with a "Hands" section; `autoNextHand` + Deal next hand (server `awaitingNext`, host op `nextHand`, 2 new server tests); `showHandStrength` live hand on your nameplate (`handStrength.ts` + 3 tests). Real-GPU run: tips, click doesn't flip the switch, live "Eight-high", waits on hand #1 until Deal → hand #2, no errors. 300 tests, typecheck pass.
- **S27, S11 (J.1 deal + flip)**: new pure `anim/cardMotion.ts` (`flipTurn`, `flipSquash`, `tossHeight`, `dealSpin`) + `test/cardMotion.test.ts` (11 tests: curve ends, wind-up, overshoot, smoothness, squash bounds, toss peak, spin unwind; Mover flip never puts a corner under the felt). `Mover` gets `spin` and `flipRadius` (flip only when the face turns over; chips unaffected), `sx`/`sy` squash; `Cards.tsx` uses them for every card (hole cards 1 turn of spin off the deck, board 0.25). Real-GPU short run (5 players, 1280×720): spin mid-deal and end-over-end flop flips visible, all land square, no errors. 311 tests, typecheck pass.
- **S28, S12 (J.2 actions)**: measured the sprite (knock raps ~5 and ~150 ms, fold flick ~15 / landing ~140 ms, chip hits in the first 15 ms), so chip sounds now wait for touchdown. `Mover` gained `land`, `shape`, `tumble`, `wobble`, `tumbleRadius`, `scaleFrom`; `tossHeight(t, land, shape)` (defaults unchanged). Toss / slam / post / sweep chip styles, fold flick, felt ripples (1 draw, hidden idle). 11 new tests (tumble flat at touchdown + rest, wobble bounds, slam peaks later and drops harder, chip never under the felt, late shrink, ripple, timing fits each pause, sound after touchdown with the same total). Real-GPU run at quarter speed (slowed page clock): check ring, slam ring, fold flight, muck clears; rings then brightened. 322 tests, typecheck pass. Note: one `npm test` run failed every suite with "reading 'config'" right after doc writes (OneDrive?); reruns pass.
- **S29, S13 (J.3 all-in, J.4 board)**: stage `focus`/`stamp`/`flopPile`/`squeeze`, set by the script; new `T.allInWindup`, `flopLand`, `flopFan`, `squeezeLand`, `squeezePeel` (`flopCard` gone), `showMs` matches. Scene: Chips wind-up, CameraRig push, Lights flare, Stamp, Cards pile/fan/peel. 12 new tests (push envelope smooth, wind-up flat at both ends, flare, peel hinge stays on the felt, push strengths, script: flop pile then fan, squeeze order + push length, small river untouched, wind-up before the chips move, stamp id = push id). Real-GPU quarter-speed runs: all seen; your stamp first covered your hero cards, now sits beside them. Then your note: your own bet (chips + pill) moved to the right of your cards (`HERO_BET` in layout.ts, + 1 test); real-GPU shot: clear of the hero hand.
- **S30, S14 (J.5 showdown)**: ordered reveals with a rank sting each + `T.revealLast` before the last; winners' fives glow (splits light both), others dim 0.4, winning hole cards rise; lone-winner camera cut; split crack (stage `crack`, `T.splitCrack`) then per-winner cascades (`cascadeCount` 4–14, pile drains in 5 steps, clatter at first touchdown, last chip at the end). `showMs` adds the two new beats. 12 new tests (crack spring, hop, cascade count + fit, drain steps, sting growth + recipe, script: order/sting/breath, lone winner, split, fold win). `sidepots.mcp.js` fixed for the S9 host rows (`.muted` → `.pname-meta`), passes at 1280 (no overlaps, banner never over your turn). Real-GPU showdown run: cascade, cut, glow, dim seen; no errors.
- **S31, S15 (J.6 HUD juice, J.7 comfort)**: `shared/hudMotion.ts` (`beatIndex`/`beatPhase`/`beatScale`, `countMs`, `bigGrowth`) + `shakeAngles` in `anim/dramaMotion.ts`, 9 tests. CountUp scales with the jump, pops big or dips; toasts/banner spring out; action buttons spring in + squash; turn nudge (CSS); seat ring heartbeat + HUD `TimerTicks`; ⚙ `ComfortMenu` (`useUi.reduceMotion`/`shake`, saved; `.reduce-motion` on `<html>`); CameraRig skips pushes under reduce motion and shakes on stamp / tier ≥ 7. Shots found the S14 winner cut pushing bottom seats off screen at 1920 → pan only. `shots.mcp.js` + `hud.mcp.js` "Seats" selector fixed (the ⓘ tip joined its label in S10c; 12p shots had silently failed since). A stale dev pair from session 30 held 5173/8787 (SQLITE_BUSY): ran our own on 5175/8788 (runbook step 6). Quick shots 4/4 layout ok, no errors.
- **S31b, Y12a (your notes F25–F28)**: `handLabel()` + test; hero pod left of the cards (`heroLayout` plate/labelY, cards right of centre), `HeroHandLabel`; badges at the rail (`BADGE_GAP`), head points gone; pitch 60°, `fitOverview` 86° + stage `overview` (director showdown/award, cleared at handStart, sync on rebuild); hero cards leave the hero layer from above and lie face up at your seat; face-up hands upright toward you; pushes gentler, no pan from above. Tests: overview framing at 5 sizes × 6 tables, fill ≥ 66 %/64 %, overview set/cleared. Your own `npm run dev` (02:35) holds 5173/8787: checks ran on 5175/8788 (mine stopped once it hit your SQLite).
- **S32, Y12b (your notes F29–F35)**: server `shuffleSeats` + `autoNextHand` default off (2 new server tests; harness `auto` option); framing `railGap`/`overviewRailBottom`, hero cards up 6 px; camera home on each new hand; welcome panel Take a seat / Shuffle seats; Seat N spots; Tucker Poker; game-character CSS layer; e2e scripts press Deal next hand. Real-GPU scratch runs at 1280 and 1920, no errors. 389 tests, typecheck pass.
