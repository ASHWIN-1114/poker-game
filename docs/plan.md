# poker_game: Plan

Status: **Art direction locked ("The Velvet Room", see [art-direction.md](art-direction.md)). Rules engine and
room server done and tested. Client not started yet.** See "Where we stopped" below.

## Where we stopped (2026-12-21)

**Done and committed**
- `packages/engine`: pure rules. Secure shuffle, evaluator with every tie-break, NL/PL/FL, antes, short
  blinds, min-raise and incomplete all-in re-opening, side pots, odd chips, moving button, per-viewer
  redaction (`viewFor`). 79 tests including property tests.
- `packages/protocol`: zod-validated client messages, server message types, host settings with defaults,
  character schema, 10 character presets, `randomAvatar`.
- `apps/server`: `Room` class (pure, 22 tests): join/reconnect by token, host, seats, buy-in, rebuy, stand,
  sit out, turn timer + time bank, auto check/fold, short clock when disconnected, pause/resume, kick,
  transfer host, chip adjust, ledger + settlement, show cards, rabbit hunt, chat/emotes/throwables,
  spectator card visibility, last hand, dev bots. Cloudflare Durable Object adapter (hibernating
  WebSockets, alarms, persisted state) verified locally with `wrangler dev` and bots playing hands.
- Assets downloaded (CC0, see [credits.md](credits.md)): billiard hall HDR, felt/leather/walnut/floor textures.
  Fonts: Inter + Fraunces via Fontsource.
- `apps/client` is a placeholder page; Vite proxies `/api` (WebSockets) to wrangler on 8787.

**Next steps, in order**
1. **Sound assets:** Kenney "Casino Audio" (CC0) for card and chip sounds. The zip link is not in the
   page HTML; download it from kenney.nl by hand or pick another CC0 pack. Add to `credits.md`.
2. **Client foundation:** Zustand store + WebSocket client (`net/`): connect to `/api/room/:code/ws`,
   keep the token in localStorage per room, reconnect with backoff, clock offset from `serverNow`.
3. **Lobby:** home (create room with a random code, or join by code), name + **character creator**
   (presets + every option in the schema, live 3D preview, "look taken" error from the server).
4. **Velvet Room scene** (per art-direction.md): room (wainscoting, wallpaper, back bar, sconces, curtains,
   palms, distant table, carpet), table with textured felt/leather/walnut, pendant key light,
   HDR environment, AgX, light bloom, background depth of field. Limited camera (about ±28° yaw,
   30–62° tilt, 85–115% zoom, never below the table, V or double-click resets).
5. **Pieces:** instanced chips (denomination colours; stacks, bets, pot), card atlas, dealer button,
   oval seat layout for 2–15, procedural "Table Folk" characters with idle, reactions and emotes,
   portrait slot above each seat.
6. **Animation director:** play server `events` in order (deal, bets, streets, showdown, awards),
   then snap to the latest `view`.
7. **HUD:** seat badges (name, stack, timer ring, last action), action bar (fold/check/call/raise,
   presets ½ ⅔ pot all-in, slider, keyboard), pre-actions, chat bubbles + input, emote/throw menu,
   hand result banner, sit-down/buy-in and rebuy dialogs.
8. **Host panel:** every field in `SettingsSchema`, plus start, pause/resume, last hand, kick, transfer
   host, chip adjust, add/remove bots. Ledger panel with who-owes-whom.
9. **Playwright e2e:** several tabs as different players playing full hands; check screenshots.
10. Then the earlier plan continues: juice pass, crew identity + lifetime stats, tournaments, deploy.

Decisions and their reasons are logged in [decisions.md](decisions.md).

---

## 1. Game feel principles

### What makes a poker night with friends memorable
- **Stories, not hands.** Nobody remembers a pot of 40 chips; everyone remembers the
  bad beat, the bluff with 7-2, the guy who folded a full house. The game must
  *notice* these moments and replay them.
- **Faces at the table.** The fun is watching reactions: the tank, the slow roll,
  the sigh. We have no faces yet, so avatars, emotes and timing must carry it.
- **Ritual and rhythm.** Shuffle, deal, the riffle of chips, "your turn, Dave".
  A steady rhythm, with tension slowing it down at the big moments.
- **Banter and grudges.** Rivalries build over a night and over months. "You
  always call me down." The game should keep score of grudges.
- **Low stakes, high drama.** Money doesn't matter; pride does. Bragging rights,
  titles and highlights are the real currency.

### What polished stylized games do (and what we steal)
| Game | Lesson | How we use it |
|---|---|---|
| Balatro | Numbers that *feel* big: shake, scale pops and rising pitch as values climb | Pot total counts up with ticking pitch; all-in amounts thump |
| Hearthstone | Physical objects with weight; big cards get bigger entrances; idle toys on the board | Cards have heft and wobble; premium hands get a legendary-style reveal; poke-able table toys |
| Overcooked | Readable chaos; bold silhouettes; whose-turn clarity under pressure | Active seat is unmistakable from across the table; timer gets frantic |
| Fall Guys | Lovable, squishy characters; failure is funny | Bean-ish avatars that flop when they bust; folding is a comedic beat, not a punishment |
| Clash Royale | A tiny emote set that says everything; taunts that are cheeky not toxic | 8 quick emotes plus throwables, one keypress each |

### Rules of juice
1. **Anticipation → action → follow-through** on every motion (wind-up, snap, settle with overshoot).
2. **Squash and stretch** on anything that lands: cards, chips, buttons.
3. **Sound on every touch**, pitched slightly at random so repeats don't grate. Layer a
   tactile sound (card slap) with a musical one (a note that fits the score).
4. **Escalate with stakes.** The bigger the pot, the bigger the feedback: chip pile size,
   camera push, music layer, shake intensity. Small pots stay quiet so big ones land.
5. **Tension = time.** Slow down at the river, the all-in and the showdown. Speed up
   routine stuff (folds preflop, blinds posting).
6. **Clarity beats spectacle.** Effects never hide whose turn it is, the pot or the board.
   Effects finish in under 1.2 s unless the moment deserves more, and players can skip.
7. **Gentle camera.** Small pushes and drifts, never motion-sickness swings.
   Screen shake is short, only for big moments, and can be turned off in settings.
8. **Every number animates.** Stacks, pots and bets count up and down; never snap.

### Feedback for every action
| Moment | Animation | Sound | Camera | Extra |
|---|---|---|---|---|
| Shuffle | Riffle-and-bridge in the dealer area | Riffle | Idle drift | Doubles as the "between hands" breather |
| Blinds post | Chips hop from stacks to the line | Light clicks | – | Fast, unobtrusive |
| Deal hole cards | Cards flick out in an arc, spin and land with squash | Slap per card, rising pitch | – | Your cards flip up with a little lift |
| Peek at own cards | Cards tilt up toward you; hold to peek (optional "squeeze") | Paper slide | Slight lean in | Squeeze mode for big pots |
| Check | Knuckle-rap on the felt, ripple ring | Two knocks | – | Avatar taps |
| Bet / call | Chips slide from stack to line, stack topples into place | Chip clatter that grows with size | – | Amount pops above, counts up |
| Raise | Chips *slam*, short bounce of nearby cards | Heavier clack + whoosh | Tiny push toward raiser | Raise-size label flashes |
| All-in | Wind-up, whole stack shoves; table rumble, light flare | Bass thump + crowd "ooh" | Push in on the shover | Music layer kicks in; "ALL IN" stamp |
| Fold | Cards flick away, tumble, fade; avatar shrugs | Flick | – | Comedic but quick |
| Flop | Three cards fan out face-down, then flip one by one | Tick, tick, tick | Small dolly to board | – |
| Turn | Single card with a pause before the flip | Drum roll (short) | Push | – |
| River | Slowest reveal; rim-light sweep; optional squeeze if all-in | Drum roll + hit | Push + slight tilt | Hearts beat in big pots |
| Showdown | Cards flip in turn order; best hand rises and glows | Sting per rank (pair < quads) | Cut to winner | Hand-name banner with tier styling |
| Win pot | Chips burst and stream to the winner; coins jingle up | Cascade + "cha-ching" scaled to size | Hold on winner | Stack grows with overshoot |
| Split pot | Pot cracks in half and slides to both | Two cascades | Two-shot | Odd chip gets a cheeky "+1" |
| Bad beat | Board card that cracked them glows red; loser's avatar melts | Sad trombone (toggle) | Linger on loser 0.5 s | Logged as a highlight |
| Bust out | Avatar flops, ghost-floats to rail | Deflate | – | "Busted by X" plaque; rebuy prompt |
| Your turn | Seat ring pulses, action bar slides up | Soft chime | – | Optional tab title + browser notification |
| Timer low | Ring turns red and shakes, ticking speeds up | Ticking | – | Last 5 s audible to everyone |

---

## 2. Art directions (pick one after the Milestone 0 look test)

All three target **balanced mid-tones**: warm key light, soft fill, readable contrast,
no blown highlights, no near-black backgrounds. All three use the same geometry pipeline,
so switching is cheap during the look test.

### A. "Toybox": vinyl toys and clay on a cozy tabletop
- **Mood:** a board-game night at a friend's place. Warm, tactile, cute but confident.
- **Palette:** felt sage `#6FA58A`, terracotta `#D9734E`, mustard `#E8B54A`,
  cream `#F3E6CF`, plum `#7B4B6A`, ink `#2E2A33`. Background: warm taupe room `#8C7A6B`.
- **Materials:** soft-matte plastics (high roughness, a hint of clearcoat on chips),
  fuzzy felt via fresnel sheen, faint fingerprint-y noise. Everything has big bevels.
- **Lighting:** one warm key (soft shadows), cool bounce fill, gentle AO. Slight tilt-shift
  depth of field so the table reads as a diorama.
- **Camera:** high 3/4 view, slightly orthographic feel (narrow FOV ~30°), slow idle drift.
- **Cards:** thick, rounded tiles like a premium board game; big chunky pips; face art drawn
  in a flat illustrative style. Back: embossed crew logo.
- **Chips:** chunky toy tokens with deep edge notches, thick and stackable like checkers.
- **Table:** rounded racetrack, puffy padded rail with button-tufting, sage felt.
- **Seats:** vinyl-toy bean avatars on stools; a round "portrait plinth" behind each for
  the future webcam.
- **References:** Animal Crossing furniture, Kirby and the Forgotten Land props, vinyl art toys, Fall Guys.

### B. "Prime Time": a 1970s TV game show
- **Mood:** you are contestants on a glamorous TV show. Showbiz, applause, big reveals.
- **Palette:** burnt orange `#E2703A`, teal `#2F8F8A`, cream `#F1E4C8`, warm red `#C8413B`,
  gold `#E9B949`, walnut `#5B3A29`. Background: soft-focus studio set `#6E5A6E`.
- **Materials:** glossy lacquered plastics and wood veneer, brushed gold trim,
  light-bulb marquee strips (emissive with light bloom), felt as a satiny vinyl.
- **Lighting:** studio three-point; colored rim lights per seat that flare on your turn;
  spotlight that tracks the active player. Bloom on bulbs only.
- **Camera:** "broadcast" camera: smooth cuts and dollies for big moments, replay wipes
  with a TV-style lower-third for highlights.
- **Cards:** retro rounded cards with bold geometric faces, giant flip-panel reveals for the
  board like a game-show tally board.
- **Chips:** glossy disc tokens with a gold rim, stacking into neat towers.
- **Table:** sunken circular stage table with a marquee ring that lights up per pot size.
- **Seats:** contestant podiums with name plates (portrait slot = the podium screen).
- **References:** Family Feud / Price is Right set design, Jackbox, Cuphead's UI flair (not its style).

### C. "Lantern Tavern": hand-painted fantasy inn
- **Mood:** a warm tavern card game after an adventure. Cozy, crafty, a bit mischievous.
- **Palette:** oak `#8A5A3B`, moss felt `#4F7A55`, brass `#C9A14A`, parchment `#EAD9B5`,
  berry `#A23E48`, dusk blue `#3F5A7A` (background).
- **Materials:** gradient-mapped toon shading with painted textures, chunky wood grain,
  brass that catches a soft rim light. Lightly outlined silhouettes.
- **Lighting:** warm lantern key over the table, cool window fill, floating dust motes;
  candle flicker kept subtle.
- **Camera:** slightly lower, more intimate 3/4 angle (FOV ~40°), gentle sway.
- **Cards:** thick parchment cards with illustrated court cards (our own characters),
  wax-seal card backs.
- **Chips:** stamped coins and gems: copper, silver, gold, emerald, ruby per denomination.
- **Table:** round oak table with an inlaid felt circle, carved rim, tankards as table toys.
- **Seats:** carved chairs with critter-folk avatars; portrait slot = a framed painting
  above each chair.
- **References:** Hearthstone tavern, Gwent, Sea of Thieves, Ghibli interiors.

**My pick going in: A, Toybox.** It best matches "chunky, tactile", fits squash-and-stretch
naturally, scales to 15 seats without clutter, and is the cheapest to make polished
procedurally (no hand-painted textures). B is the strongest for spectacle; C is the
riskiest to make look premium without an artist.

---

## 3. Features (fun vs effort)

Fun: 1–5. Effort: S (≤1 day), M (2–4 days), L (a week+). **v1** = in version 1.

### Social and reactions
| Feature | Fun | Effort | v1 |
|---|---|---|---|
| Quick emotes (8, number keys) with avatar animation | 5 | S | ✅ |
| Throwables: tomato, rose, chip, confetti, rubber duck, arc to a target seat | 5 | M | ✅ |
| Chat speech bubbles over seats | 4 | S | ✅ |
| "Tank" indicator: avatar visibly sweats when someone takes long | 4 | S | ✅ |
| Show one card / show both after winning uncalled | 4 | S | ✅ |
| "Rabbit hunt": reveal the cards that would have come | 4 | S | ✅ |
| Nicknames and titles earned from stats ("The Rock", "Calling Station") | 5 | M | ✅ |
| Table toys you can poke (bobblehead, stress ball) while waiting | 3 | S | ✅ |
| Bets between spectators on who wins the hand (fake points) | 4 | M | |
| Custom emote/sound uploads per crew | 4 | L | |

### Spectacle and highlights
| Feature | Fun | Effort | v1 |
|---|---|---|---|
| Hand-rank reveal stings (bigger for rarer hands) | 5 | M | ✅ |
| Big-moment slow-mo for all-in and river | 5 | M | ✅ |
| Auto highlights: biggest pot, bad beat, hero call, bluff shown | 5 | M | ✅ |
| Instant replay of the last hand (animated from the hand log) | 5 | M | ✅ |
| Night recap: end-of-session awards screen ("Biggest Bluff", "Unluckiest") | 5 | M | ✅ |
| Shareable highlight card (image of the hand) | 4 | M | |
| Bad-beat jackpot meter (fake points, builds over the night) | 4 | S | |

### Rivalries, stats and progression
| Feature | Fun | Effort | v1 |
|---|---|---|---|
| Lifetime stats per player (hands, VPIP, PFR, wins, biggest pot) | 4 | M | ✅ |
| Head-to-head rivalry record shown when two rivals clash | 5 | M | ✅ |
| Nemesis tag: the player who's taken the most from you | 5 | S | ✅ |
| Hand history browser with replays | 4 | M | ✅ |
| Crew leaderboard and season standings | 4 | M | |
| Cosmetic unlocks from milestones (card backs, chip sets, hats) | 4 | L | |
| Achievements ("Win with 7-2", "Flopped quads") | 4 | M | |

### Home-game rule spice (pure poker, host toggles)
| Feature | Fun | Effort | v1 |
|---|---|---|---|
| Straddle (UTG, optional Mississippi) | 3 | S | ✅ |
| Run it twice (when all-in, players agree) | 5 | M | ✅ |
| 7-2 bounty (everyone pays the winner who shows 7-2) | 5 | S | ✅ |
| Bomb pot every N hands (everyone antes, straight to flop) | 5 | M | ✅ |
| Bounties on players (tournament) | 4 | S | with tournament |
| Party-mode modifier deck (later, per interview) | 5 | L | later |

### Host and quality-of-life
| Feature | Fun | Effort | v1 |
|---|---|---|---|
| Join by link, pick name, crew PIN | – | M | ✅ |
| Reconnect to same seat; away timer auto-check/fold | – | M | ✅ |
| Sit out / sit in, "back next big blind" | – | S | ✅ |
| Pre-action buttons (check/fold, call any) | 3 | S | ✅ |
| Bet sizing buttons (½ pot, ⅔, pot, all-in) + slider + keyboard | 3 | S | ✅ |
| Ledger: buy-ins, cash-outs, who-owes-whom settlement | 4 | M | ✅ |
| Spectators with host-controlled card visibility | 3 | M | ✅ |
| Browser notification when it's your turn and the tab is hidden | 3 | S | ✅ |
| Dev bots to fill seats | – | M | ✅ (host toggle) |

---

## 4. Host settings and formats

### Formats
- **Cash game (v1, main mode).** It's how friend groups actually play: drop in, rebuy,
  leave whenever. The ledger makes the most sense here.
- **Tournament (milestone 6).** Blind levels, rebuys/add-ons, payouts, bounties.
- **Sit & Go = a tournament preset** that auto-starts when N seats are filled. No separate
  engine: one tournament mode with presets ("Turbo SNG", "Deep Stack", "Home Classic").
- Not doing: multi-table tournaments (one table only per CLAUDE.md), other variants.

### Expected settings
**Table:** seat count (2–15), betting structure (NL / PL / Limit), small/big blind,
ante (none / per player / big-blind ante), straddle rules, starting stack, min/max buy-in,
rebuy allowed (and when: anytime / only when busted / only below X), max rebuys,
top-up rule.
**Timing:** action timer (seconds), time bank per player (and refill per N hands),
away-player behavior (check/fold immediately or after timer), auto sit-out after N timeouts,
pause between hands, delay before next hand.
**Tournament:** level duration, blind schedule (presets + editor), break schedule,
rebuy period, add-on, payout structure, late registration levels.
**Room control:** pause/resume, kick, ban from room, approve seat requests,
move players' seats, give host to someone else, lock room, end session,
spectators allowed, spectator card visibility (none / after hand / live).
**Chips:** chip adjustment (with a ledger entry), denominations shown, ledger on/off.

### Unexpected settings hosts will love
- **"Last orbit" button:** announces final orbit, ends cleanly with the recap screen.
- **Blind-up vote / host override mid-game:** "blinds double next hand" with a
  fanfare.
- **Bomb pot frequency** and **7-2 bounty size**.
- **Run-it-twice policy:** never / ask players / always.
- **Show-all on all-in** (cards turn face up when action is closed).
- **Reveal-on-fold for fun:** folded cards shown at hand end (house rule, off by default).
- **Rabbit hunt allowed** on/off.
- **Dramatic mode:** slow-mo strength, shake, sad trombone, crowd reactions.
- **Chat:** profanity filter on/off, throwables on/off, cooldowns.
- **Table theme:** felt color, card back, crew logo on the table.
- **House-rule presets:** save settings as "Friday Night" and reload next time.

---

## 5. Interview answers (round 1–2)
| Question | Answer |
|---|---|
| Betting structure | Host chooses NL / PL / Limit |
| Returning players | Crew + name + 4-digit PIN; device remembers |
| Hosting | Free; local fallback if free tier can't handle a long night (see stack) |
| Usual table | 7–8 players, sometimes 10. Engine and layout still support 2–15 |
| Party modifiers | Pure poker core; party mode later |
| Spectators | Host chooses; default no hole cards |
| Chat | Text bubbles + emotes + throwables; profanity filter host toggle |
| Bots | Dev/test bots only, behind host toggle |

---

## 6. Technical plan

### Stack
| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript** everywhere, pnpm workspaces | One type system for engine, protocol, server and client |
| Rules engine | Pure TS package, no deps; **Vitest** + **fast-check** property tests | Required to be UI-free and thoroughly tested; property tests catch chip-conservation and side-pot bugs |
| Server | **Cloudflare Workers + Durable Objects** (one object per room, WebSocket Hibernation, SQLite storage) | Free plan covers us: 100k requests/day, 13,000 GB-s/day. A room awake for a whole 4-hour night uses about 1,800 GB-s (128 MB × 14,400 s), so roughly 28 room-hours per day fit for free. Incoming WebSocket messages bill at 20:1, so a night's actions cost ~1–2k requests. Room state survives reconnects and server restarts. |
| Local fallback | Same code via `wrangler dev`, shared with `cloudflared` quick tunnel | Zero-account, zero-cost "host from my PC" mode with identical behavior. No second server to maintain. |
| Persistence | Durable Object SQLite: one **Crew** object holds members, PIN hashes, stats, rivalries, hand history | Stats are per crew, so one object per crew is a natural fit; no extra database service |
| Client | **Vite + React + React Three Fiber + drei**, **Zustand** store | React for HUD and host panel; R3F for the scene, with all per-frame animation done imperatively in `useFrame` (no React re-renders in the loop) to protect 60 fps |
| Animation | **GSAP** timelines for choreographed sequences; small springs for idle motion | Deal/showdown sequences are timelines; GSAP is free and battle-tested |
| Rendering | three.js WebGL2, **InstancedMesh** for cards and chips, one card atlas texture, `postprocessing` (bloom, vignette, SMAA) | Keeps draw calls well under 100 even at 15 seats |
| Audio | **Howler.js** with audio sprites; CC0 packs (e.g. Kenney) plus jsfxr placeholders | Low latency, pitch variation, one file per sound bank |
| Validation | **zod** schemas for every client message | Server rejects malformed input before it touches the engine |
| E2E tests | **Playwright**, several browser contexts per test as different players | Required by CLAUDE.md; plus screenshot checks |

### Architecture in one picture
```
 browser tab (player)                       Cloudflare
 ┌──────────────────────┐   WebSocket   ┌──────────────────────────────┐
 │ React HUD  + R3F scene│◀────────────▶│ Worker (router, static files) │
 │ Zustand store         │  events +     │   └─ RoomDO (one per room)   │
 │ animation director    │  views        │       engine.apply(action)   │
 └──────────────────────┘               │       viewFor(seat) → send   │
                                         │   └─ CrewDO (stats, PINs)    │
                                         └──────────────────────────────┘
```
- **Engine:** `applyAction(state, action) → { state, events }`. Deterministic given a deck;
  the server injects a deck shuffled with `crypto.getRandomValues` (Fisher–Yates with
  rejection sampling). Tests inject fixed decks.
- **Redaction:** `viewFor(state, seat | spectator)` lives in the engine and is tested
  to never include another seat's hole cards before showdown. The server only sends views
  and events filtered by `viewFor`; full state never leaves the Durable Object.
- **Event stream for animation:** the client gets events ("dealt", "bet", "flop",
  "potAwarded") and plays them through an **animation director** queue; a snapshot is sent
  on join/reconnect so a returning tab rebuilds the table instantly.
- **Timers:** Durable Object alarms drive the action timer, so they still fire when
  everyone disconnects.

### Folder structure
```
poker_game/
├─ apps/
│  ├─ client/            Vite + React + R3F
│  │  └─ src/
│  │     ├─ scene/       table, cards, chips, seats, camera, effects
│  │     ├─ director/    event queue → animation timelines
│  │     ├─ hud/         action bar, host panel, chat, overlays
│  │     ├─ audio/
│  │     ├─ net/         WebSocket client, reconnect, store sync
│  │     └─ looktest/    Milestone 0 scenes (removed after art lock)
│  └─ server/            Cloudflare Worker: RoomDO, CrewDO, router
├─ packages/
│  ├─ engine/            pure rules: cards, evaluator, betting, pots, hand flow, viewFor
│  ├─ protocol/          message types + zod schemas
│  └─ bots/              dev bots (also used by e2e tests)
├─ e2e/                  Playwright multi-tab tests
└─ docs/                 plan.md, decisions.md, art-direction.md
```

### Milestones (each ends with something you can play or open)

**M0: Look test.** ✅ built. `npm run dev`, then keys **1–4** switch place (**Prime Time** game show,
**Lantern Tavern**, **Papercraft**, **Space Lounge**) and **C** layers **comic cel-shading** (toon bands +
ink outlines) on any of them, so 8 looks in all (decisions #14–15). Each scene loops one scripted hand: shuffle → deal to 8 seats →
bets (one slammed raise), folds → flop/turn/slow river → showdown → pot to the winner, with synthesized
sound and an FPS / draw-call counter. *You pick a direction; I lock it into
`docs/art-direction.md`.*

**M1: One playable table.** First the engine with full tests (side pots with several
all-ins, split pots and odd chips, min-raise and incomplete all-in raises, heads-up order,
button movement on bust/leave, every tie-break; NL/PL/Limit). Then the Room server,
join by link + name, 2–15 seats, action bar with sizing buttons, reconnect to seat,
action timer with auto-check/fold, basic host controls (start, pause, kick, blinds,
stacks). Visuals: the chosen direction with basic animation. Dev bots to fill seats.
Playwright test plays full hands across several tabs. *Deployed to a free URL so your
crew can play a real night.*

**M2: Juice pass.** Everything in the feedback table above: deal, bets, all-in, river,
showdown stings, pot cascades, camera moves, sound and music layers, number count-ups,
screen-shake toggle. Perf budget checked (draw calls, GC during animations).
*A night that feels like a video game.*

**M3: Social.** Avatars with simple customization, emotes, throwables, chat bubbles,
tank indicator, show cards, rabbit hunt, table toys, turn notifications, spectators with
host card visibility. *Trash talk works.*

**M4: Host powers + ledger.** Full host panel (every setting above), house-rule presets,
straddle, bomb pots, 7-2 bounty, run it twice, last-orbit, ledger with settlement screen.
*The host runs a real home game.*

**M5: Crew, stats and memories.** Crew + PIN identity, lifetime stats, hand history with
replay, rivalries and nemesis, auto highlights, titles, end-of-night recap awards.
*Coming back next week means something.*

**M6: Tournaments.** Blind levels, breaks, rebuys/add-ons, payouts, bounties,
Sit & Go presets. *Tournament night.*

**M7: Polish.** Phone layout where it costs desktop nothing, accessibility (reduced motion,
color-blind card suits option), loading and onboarding, final perf pass.

Later (not planned in detail): party-mode modifiers, voice/video in portrait slots,
cosmetic unlocks, crew seasons.
