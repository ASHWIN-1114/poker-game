# poker_game: Design reference

The long-form design: game-feel rules, the feature list, host settings, formats, interview answers and the
technical plan. **Not the control file**: progress, the current task and the order of work live in
[plan.md](plan.md). Section numbers below are kept from the original plan so older notes still match.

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
| Fall Guys | Lovable characters; failure is funny | Characters act out busts and folds (a slump, a toss of the cards); folding is a comedic beat, not a punishment |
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

## 2. Art direction

The look lives in [art-direction.md](art-direction.md): v2 "The Velvet Room, after hours", a cozy casino card
room with modelled, stylized characters. Earlier options (Toybox / Prime Time / Lantern Tavern, then the
tabletop A/B/C look test) were dropped.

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
**Table:** seat count (2–12), betting structure (NL / PL / Limit), small/big blind,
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
| Usual table | 7–8 players, sometimes 10. Engine and layout support 2–12 (decision 41) |
| Party modifiers | Pure poker core; party mode later |
| Spectators | Host chooses; default no hole cards |
| Chat | Text bubbles + emotes + throwables; profanity filter host toggle |
| Bots | Dev/test bots only, behind host toggle |

---

## 6. Technical plan

### Stack
| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript** everywhere, npm workspaces | One type system for engine, protocol, server and client |
| Rules engine | Pure TS package, no deps; **Vitest** + **fast-check** property tests | Required to be UI-free and thoroughly tested; property tests catch chip-conservation and side-pot bugs |
| Server | **Cloudflare Workers + Durable Objects** (one object per room, WebSocket Hibernation, SQLite storage) | Free plan covers us: 100k requests/day, 13,000 GB-s/day. A room awake for a whole 4-hour night uses about 1,800 GB-s (128 MB × 14,400 s), so roughly 28 room-hours per day fit for free. Incoming WebSocket messages bill at 20:1, so a night's actions cost ~1–2k requests. Room state survives reconnects and server restarts. |
| Local fallback | Same code via `wrangler dev`, shared with `cloudflared` quick tunnel | Zero-account, zero-cost "host from my PC" mode with identical behavior. No second server to maintain. |
| Persistence | Durable Object SQLite: one **Crew** object holds members, PIN hashes, stats, rivalries, hand history | Stats are per crew, so one object per crew is a natural fit; no extra database service |
| Client | **Vite + React + React Three Fiber + drei**, **Zustand** store | React for HUD and host panel; R3F for the scene, with all per-frame animation done imperatively in `useFrame` (no React re-renders in the loop) to protect 60 fps |
| Animation | **GSAP** timelines for choreographed sequences; small springs for idle motion | Deal/showdown sequences are timelines; GSAP is free and battle-tested |
| Rendering | three.js WebGL2, **InstancedMesh** for cards and chips, one card atlas texture, `postprocessing` (bloom, vignette, SMAA) | Keeps draw calls well under 100 even at 12 seats |
| Audio | **Howler.js** with audio sprites; CC0 packs (e.g. Kenney) plus jsfxr placeholders | Low latency, pitch variation, one file per sound bank |
| Validation | **zod** schemas for every client message | Server rejects malformed input before it touches the engine |
| E2E tests | **Playwright**, several browser contexts per test as different players | Required by CLAUDE.md; plus screenshot checks. How often: plan.md "How much to test" |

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

### Folder structure, milestones

The current folder map and layer rules are in [runbook.md](runbook.md). The order of work (the old M0–M7
milestones, now phases) is in [plan.md](plan.md).
