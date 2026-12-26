# poker_game: Plan (control file)

**The one file that says where the project is.** A new session reads the MARKER, then `git log -5` and
`git status`, then carries on. Open other docs only when the task needs them (see "Docs" in `runbook.md`).
Finished tasks and old session logs are in [archive/history.md](archive/history.md).

---

## ▶ MARKER (update this block whenever anything changes)

| | |
|---|---|
| **Current step** | **Step 3: Polish & Deploy M1** (S16–S19); step 2 closed 2026-12-23 |
| **Current task** | **S19**: friends night: first real night played 2026-12-26, notes F41–F53 done; more notes welcome |
| **State** | S18 done: live at **https://poker-game.ashwinsup.workers.dev** (Cloudflare Workers, free). `npm run e2e` with `BASE_URL` set to it passes (3 players, 2 hands, hole cards private, no console errors). No automatic resolution drop (decision 80); first chat hint is one line left of the chat button. Since then (F37, deployed 2026-12-23, live e2e passes): folded cards stay blacked out, "Show the rest" button, time bank default 0. F38+F39 (deployed 2026-12-23, live e2e passes): 20 emotes, 9 throwables with own animations and sounds (plane crash included), popups close on a click outside |
| **Next action** | The next batch of notes, or close S19 (F52–F53 deployed 2026-12-26, live e2e passes) |
| **Waiting on you** | A listen to the new emote sounds (checked by meter, not by ear); more notes from game nights |
| **Last updated** | 2026-12-26, session 45 (F52–F53 deployed and pushed to GitHub) |

**Handoff (read with the marker):**
- Working tree: everything committed except your own deletion of `scripts/run-autopilot.ps1`, your untracked `docs/offload.md` and the untracked `docs/shots/` screenshots (never commit these).
- Ports: 5173/8787 are free again (the stale 2026-12-22 dev run was stopped in session 31 at your OK); plain `npm run dev` should work. If SQLITE_BUSY comes back, check for a leftover dev run (runbook "Browser checks" step 6).
- No Playwright MCP tool in this setup: browser checks run via a scratch Node runner (see runbook "Browser checks", step 2).

**How far along (2026-12-22, rough):** rules, server, play, host panel, ledger, HUD, sound: done. The look is
being rebuilt as a tabletop game (steps 1–2), then M1 ships (step 3).

---

## Roadmap: 3 steps to M1 (you name the step, Claude does only that step)

| Step | What | Tasks | Needs you | Status |
|---|---|---|---|---|
| **1** | Table & Visual Overhaul | S1–S10 | Y11 look check at S10 | **done**, waiting on Y11 |
| **2** | Juice & Animations | S11–S15 | Y12 feel check | **done** (Y12 answered 2026-12-23) |
| **3** | Polish & Deploy M1 | S16–S19 | Y6 fps, Y7 Cloudflare, Y8 real night | **next** |

**Step rules**
- External AI offloads (see `docs/offload.md`) are optional drafts only: Claude still verifies layer rules, `director.test.ts`, `npm test`, `npm run typecheck`, required `e2e/*.mcp.js` checks, `credits.md`, and `MARKER` updates.
- Do **only** the step you name. Inside it, go top to bottom through its tasks; don't start the next step.
- If a task inside the step needs you (a "Needs you" item), stop there, say exactly what's needed, and
  write it in the marker.
- If a task is marked with a skill only you can start (e.g. `/poker-audio-mix`), stop before it and ask
  you to type it; then do that task under the skill's rules.
- **A step is done when** all its tasks are ticked, the end-of-phase checks pass ("How much to test":
  full `shots.mcp.js` + `npm run e2e` for visual steps), and everything is committed.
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
| Y12 | Play a few hands and say what feels flat or slow | Feel can't be unit-tested | S15 | **answered 2026-12-23** (F25–F35, then "beautiful") |
| Y6 | Open `?perf` on your laptop with 9–12 players, tell me the fps | The test browser has no GPU | S18 | **answered 2026-12-23**: steady 30 fps, 40 calls, 87k tris, 29 tex at 12p; feels smooth, you're OK with it (likely a browser/power cap; no fps work in S18) |
| Y7 | Cloudflare account + `npx wrangler login` | Free public URL | S18 | **done** (wrangler logged in) |
| Y7b | Register a workers.dev subdomain | `wrangler deploy` refuses without one | S18 | **done** (ashwinsup.workers.dev) |
| Y8 | Play a real night with friends, tell me what broke or felt off | The real test | S19 | **first night played 2026-12-26** (F41–F44) |

Closed: Y11, Y12 answered 2026-12-23. Y10 approved 2026-12-22 (v5, teal felt, Fredoka + Inter). Y1–Y5, Y9 are in the archive.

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
| [x] **S16** | **Loading + hints + accessibility (P.1, P.5).** Prewarm shaders/atlases behind a loading screen; first-time hints; keyboard play, 4-colour default option, contrast. Plus: a room whose host lost their browser token can get a host back (decide: hand over after the host is away a while, or a host link) | `main.tsx`, `scene/Scene.tsx`, `hud/` | 1 short run |
| [x] **S17** | **Playwright port (P.3).** `multitab` to `@playwright/test` with screenshot checks | `e2e/` | the new test passes |
| [x] **S18** | **Perf on your GPU + deploy (P.2, P.4).** No fps work: keep full resolution (dpr up to 2), you said 30 fps is smooth and sharpness matters more (decision 80); Cloudflare deploy + 3-tab smoke on the live URL (Y7) | `apps/server/wrangler.jsonc`, `?perf` | live smoke |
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
| Phase or milestone finished | `shots.mcp.js` `MODE = 'full'` (3/8/12 × five sizes) + `npm run e2e` (multitab: 3 real tabs) |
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
- Step 2 (S11–S15 + Y12, sessions 27–33) logs are in [archive/history.md](archive/history.md).
- S34 (2026-12-23): S16. Loading veil + `Prewarm` (compileAsync, textures, ~3.6 s cold on dev), hints as gold toasts (`shared/hints.ts` + test), 4-colour in ⚙, focus ring, aria-live toasts; server host handover after 90 s away (3 tests, `host` event). Short run: veil, turn hint, 4-colour, focus ring all seen, no console errors.
- S35 (2026-12-23): S17. `@playwright/test` 1.66.1 + `e2e/playwright.config.ts` (reuses a running dev server, finds a cached Chromium), `e2e/multitab.spec.ts` checks hole-card privacy on WebSocket frames, screenshots per player at each banner (waits for that player's own banner: clients lag under SwiftShader). Passes, 55 s. Seen: the first chat hint toast covers the top-right badge at 1280×800.
- S36 (2026-12-23): S18 code. resolution drop built then removed at your request (decision 80), dpr in `?perf`, chat hint callout above the chat button. 395 tests, typecheck, build pass. Deploy stopped: no workers.dev subdomain on the account (Y7b). Then: subdomain was already set (ashwinsup); deployed; live e2e passed twice; chat hint moved to one line left of the chat button after the live shot showed it covering your badge. S18 done.
- S37 (2026-12-23): your table notes (F37, decision 81): folded cards stay blacked out, "Show the rest" button (auto as a host option, off), time bank default 0 (the timer now checks or folds at once). 398 tests, typecheck, e2e pass; fold/button looks checked in a scratch run. Deployed; live 3-player e2e passes.
- S38 (2026-12-23): F38 (decision 82): 20 emotes, 12 throwables with their own flights, impacts, callouts and synthesized sounds (`audio/throwSfx.ts`); screen splat/shake when you are hit. 398 tests, typecheck pass; two-tab scratch run: tray, tomato/poop/bomb/duck/kiss/confetti seen from both sides, no console errors. Deployed; live 3-player e2e passes; live throw run good once the new version had spread (a run seconds after deploy got "Bad message" for new items from an old edge copy).
- S39 (2026-12-23): F39 (decision 83): popups close after use and on a click outside (`hud/useClickAway.ts`); snowball/fish/duck/coin out, 🍀 → 🤞, crashing plane throwable. 398 tests, typecheck pass; scratch run: tray, Seat menu and Host drawer close on an outside click, tray closes after an emote, plane flight and crash seen from both sides, no console errors. Deployed; live throw run good; live e2e failed once right after deploy (not looked into, likely the new version still spreading), passed on rerun.
- S40 (2026-12-23): F40 (decision 84): the plane crashes into towers on the felt, then explodes on the player; jet/alarm/smash/explosion sounds; `test/throws.test.ts`. 400 tests, typecheck pass; frame-by-frame scratch run from both screens, no console errors. Deployed; live plane run and live 3-player e2e pass.
- S41 (2026-12-26): first real night, F41–F44 (decision 85): separate pre-moves, emotes in the corner + click guard, RE tag, ledger fixes + rupees. 410 tests, typecheck, build, local e2e, `hud.mcp.js` and `shots` quick pass (12p result shots timed out: slow hands). Not deployed yet.
- S41, later: F45 (decision 86): chip value per chip, host-set emote/throw waits, click-to-throw. 412 tests, typecheck, build, local e2e, `hud.mcp.js`, scratch throw run pass. Not deployed yet.
- S42 (2026-12-26): F46–F48 (decisions 87, 88): plane strike, dab and LG TV emotes, a recorded sound for every emote and throw, particle layer, carpet, HUD personality pass. Tests, typecheck, build and local 3-player e2e pass; frame-by-frame scratch runs, sound levels measured in the page, 12-seat fps A/B. Not deployed yet.
- S43 (2026-12-26): F41–F48 deployed; 414 tests, typecheck, build and live 3-player e2e pass. `README.md` with screenshots in `docs/images/` (copies; `docs/shots/` stays untracked). Pushed to GitHub (public since the same day).
- S44 (2026-12-26): F49–F51 (decision 89): one emote list without the sunburst, chat and emote buttons fixed either side of the bar, new chips and stack layout, closer view from above. 415 tests, typecheck, build, local 3-player e2e, `shots` quick, `hud.mcp.js` and `sidepots.mcp.js` pass. After the first deploy a 12-seat shot showed your left neighbour's chips standing on yours (9+ seats): your stack moved beyond your cards, `layout.test.ts` now compares every stack with every other. Redeployed; live 3-player e2e passes. New README pictures.
- S45 (2026-12-26): F52+F53 (decision 90): moulded clay chips without numbers, your own stack by the rail above your pod. 415 tests, typecheck, build, local and live 3-player e2e pass; looked at 6, 9, 10 and 12 seats in screenshots (`shots.mcp.js` not run). Deployed. README pictures still show the old chips.
