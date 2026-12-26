# Feedback log

Your feedback, in your words (lightly trimmed), and the plan task that answers each point. New feedback
goes at the bottom with a date. A point counts as closed only when its task is done **and** you've seen it.

## 2026-12-21: after playing the first table

| # | What you said | Task(s) in plan.md | Closed |
|---|---|---|---|
| F1 | "The view is not proper and the cards are not visible properly on the table" | 2.1 camera, 2.3 board cards | built 2026-12-21, waiting for you to see it |
| F2 | "The cards which I am holding are completely cut off sometimes; they should be very large and pop out" | 2.2 hero hand | built 2026-12-21, waiting for you to see it |
| F3 | "The UI is very generic, like AI generated. It needs a seamless, stylistic UI" | 1.x direction, 4.5 UI kit | |
| F4 | "It should be okay for different screen sizes, mainly laptop" | 2.6 layout, 2.7 size checks | built 2026-12-21 (all five laptop sizes at 3/8/12 players check clean), waiting for you to see it |
| F5 | "Sometimes the emojis are blocking other buttons" | 2.6 layout | built 2026-12-21 (emotes are a button beside the bar), waiting for you to see it |
| F6 | "Sometimes animations are too fast and it gets buggy. It should be smooth" | 2.5 timing + director | built 2026-12-21 (next deal waits for the show; banner never over your turn; console errors gone), waiting for you to see it |
| F7 | "All the chips should be visible properly. The pot should show the exact amount in chips" | 2.4 chips | built 2026-12-21 (exact piles, growing pot, labelled side pots), waiting for you to see it |
| F8 | "Proper sound effects. Good sound effects need to be done" | Phase 3 | built 2026-12-21; reworked after your first listen (no background loop; knock for check, new fold/flip/bet sounds, sax win and short cues), **done for now** (you may tune it later) |
| F9 | "The background needs work" | 4.3 environment | |
| F10 | "The 3D is very Roblox-like. I want it more stylized and professional, an actual game look" | Phase 1, 4.1, 4.4 | |
| F11 | "Refine character customization: too much unrelated stuff. Like Among Us (the idea, not the style): every accessory belongs to the same game. Start with a few selections and go from there" | Phase 5 | |
| F12 | "Complete the game first", then define everything | Phases 6–12 | |

## Reading of F10/F11 (Claude's notes, correct me)
- "Roblox-like" comes mostly from the characters: they're built in code from spheres and capsules with
  flat colours, so they read as primitive toys. Fixing it means a sculpted character (real modelled
  shapes, a designed silhouette, a material treatment) rather than tuning the current shapes.
- The Among Us idea: a small, designed cast where every hat, outfit and prop is something that would
  exist in *this* world (a card room), drawn in one hand, so any combination still looks like one game.

## 2026-12-21: the look you're after (answer to Y1)

| # | What you said | Task(s) | Closed |
|---|---|---|---|
| F13 | "Like a tabletop game where everything is visible, maybe Game of Life, Monopoly or even Uno, but a unique combination of everything. Don't be biased by this, just a rough idea" | 1.1–1.3 | superseded by F14 |

Claude's reading (a direction, not a copy of any of them):
- **Tabletop, everything visible:** the table is a game board. Clear view from above at an angle; every
  piece (cards, chips, button, players' tokens) is easy to see and read at a glance. Nothing hidden by the room or the camera.
- **Physical game pieces:** cards, chips and characters feel like crafted pieces of a boxed game
  (moulded plastic, printed card stock, painted wood), so they all belong to one set.
- **Bold, graphic clarity** (the Uno lesson): strong shapes, a few confident colours, big symbols.
- **Playful pieces** (the Game of Life lesson): the players feel like charming game pieces sitting at the board.
- **Board-game world** (the Monopoly lesson): the room, the menus and the customization items are all part of the same "box".

## 2026-12-21: after seeing the three tabletop looks (A, B, C)

| # | What you said | Task(s) | Closed |
|---|---|---|---|
| F14 | "I don't like any of them. Remove the paper cut completely. That style will not work. A realistic casino vibe, a bit cozy, is the one to go for. And pick a style which could actually be modeled and replicated in 3D, which doesn't look like a Roblox game, because this looks like Roblox, the characters. I want it to be stylized. Also want to have a detailed background. It should feel like one completed environment" | art-direction.md v2, plan 1.3–1.7, Phases 4–5 | |

Claude's reading:
- **Realistic, cozy casino:** real materials (felt, leather, walnut, brass, clay chips) under warm lamplight, in a
  small private card room rather than a big casino floor.
- **Modelled, stylized, not Roblox:** sculpted characters with real anatomy and textured materials, adult
  proportions pushed for appeal, acted animation. Nothing assembled from primitives in code.
- **One complete environment:** the room is a real place with depth and small moving details, built and lit
  as one set (baked lighting), not a backdrop.

## 2026-12-22: after seeing the v3 mascot slice

| # | Your words | Plan | Closed |
|---|---|---|---|
| F15 | "I need it to be [like the] reference photos. I need [it] to [have] that vibe and that level of polish, because this is very Roblox like... I want the animation polish level of Fall Guys kind of thing, and the lighting, all the things should be smooth, and the color should seamlessly match... first change the art style and then complete it. Do the research, download whatever you want. If pre-made models are there, please use. Otherwise, create proper [models]." Palette: Jackpot Night (first board) | art-direction v4, decision 47, plan 1.6a–1.6f | |

**F15 progress (2026-12-22):** 1.6a sources and 1.6b mascot done (smooth bean, outfits, springs; previews in
`docs/shots/slice/v4-wip/`, since deleted); 1.6d room script written and previewed, not baked; 1.6c table/chair, 1.6e light, 1.6f
slice still to do. F15 closes when you approve the v4 slice (Y9).

## 2026-12-22: tabletop pivot

| # | What you said | Task(s) in plan.md | Closed |
|---|---|---|---|
| F16 | "Pivot to a lean, super-polished 3D tabletop Texas Hold'em game: no characters/mascots, no character customization, no Blender assets. Crisp, tactile, juicy polish of top online card games: bold readable cards, chunky physical chips, smooth lighting, snappy animations, seamless UI" | S1–S15 | |

F10, F11, F14 and F15 (characters, customization, rooms) are dropped with the pivot (decision 52); F3 (generic UI) moves to S8–S9.

## 2026-12-23: step 1 (Table & Visual Overhaul) built

Built for F3 (generic UI) and F16 in S1–S10: v5 "Midnight Felt" palette and fonts, code-built table, light and
backdrop, new card faces and card feel, clay chips and brass puck, seat pods, action bar, panel kit and lobby;
12 seats within the perf budget. **Waiting for you to see it (Y11)**: screenshots in `docs/shots/framing/`,
then play a hand.

## 2026-12-23: after playing the overhauled table (Y11)

"Not bad, the game looks good." Points, and what answers them:

| # | What you said | Task | Closed |
|---|---|---|---|
| F17 | Raising/betting should be more polished: the field for entering how much to raise should be bigger and easier to use | S10b: bigger amount box with − / + (one big blind), type freely (clamped on Enter/blur), Enter raises | built 2026-12-23, approved ("beautiful") |
| F18 | With 6–7 players they all sit on one side; seats should be spread uniformly round the table | S10b: seated players spread evenly (`seatTs`), camera frames seated players only | built 2026-12-23, approved ("beautiful") |
| F19 | After a hand, all cards should open and show what each player had (e.g. pair); the host can turn this on/off | S10b: host switch "Show every hand at the end" (`showAllHands`, on by default): every dealt hand, folded ones too, turns up after the award with its name | built 2026-12-23, approved ("beautiful") |
| F20 | Suspense when nobody can act and cards are left: turn them slowly, one by one | S10b: runout streets pause, then flip card by card (`T.runoutPause/runoutCard`); more drama (camera push, squeeze) stays in S13 | built 2026-12-23 (basic), S13 adds more |
| F21 | If everyone folds before the board is out, still flip the rest of the board one by one | S10b: rabbit hunt is automatic (host switch "Finish the board when all fold") | built 2026-12-23, approved ("beautiful") |
| F22 | Every host control needs an explanation (icon; hover or click) so someone who doesn't know poker understands it (timer, ante...) | S10c: ⓘ on every setting and on the Game/Players sections, plain-words text (`Help` in HostPanel.tsx) | built 2026-12-23, approved ("beautiful") |
| F23 | Choose: deal the next hand automatically after N seconds, or wait until the host presses "next hand"; switch for showing cards at the end | S10c: "Deal the next hand by itself" (`autoNextHand`) + "Pause between hands (s)" + Deal next hand button (HUD and Host); show-cards switch is in the new "Hands" section | built 2026-12-23, approved ("beautiful") |
| F24 | Host switch: show each player the best hand they hold right now (high card, pair, flush...), for all players | S10c: "Show each player their hand" (`showHandStrength`, default on): each player sees **their own** live hand on their nameplate (others' cards are secret, so it can't be shown for them) | built 2026-12-23, approved ("beautiful") |


## 2026-12-23: after playing the juiced table (Y12, first notes)

| # | What you said | Task | Closed |
|---|---|---|---|
| F25 | Your name, balance and profile shouldn't sit on your cards; on the cards only your best hand, in proper words with what makes it in brackets ("High card (K)", "Pair (4s)") | Y12a: your pod (name, stack, timer) left of your cards (`heroLayout().plate`, cards shifted right so the pair stays centred); `handLabel()` pill alone on the cards ("High card (K)", "Pair (8s)", "Two pair (Qs, 6s)", "Flush (K high)", "Full house (10s over 9s)"…) | built 2026-12-23, approved ("beautiful") |
| F26 | Too much black space; uneven gaps above and below; the table should fill the screen and the profiles sit close to it | Y12a: badges just outside the rail (leftover room for 3D characters removed), no head-height frame points; table now 66–96 % of the screen width (was ≥ 52–60 %), tested in `framing.test.ts` | built 2026-12-23, approved ("beautiful") |
| F27 | While playing: mostly top-down, a little from your side, not too much | Y12a: play pitch 47° → 60°; camera pushes for big moments made gentler so they no longer crop edge seats | built 2026-12-23, approved ("beautiful") |
| F28 | When the betting and dealing are over: a full top-down view with every player's cards, who won and how | Y12a: stage `overview` (set at showdown/award, cleared on the next deal): camera glides to 86° over the whole table; every face-up hand (yours too, off the hero layer) lies upright facing you; banner + pods name the winner and the hand | built 2026-12-23, approved ("beautiful") |

## 2026-12-23: Y12 round 2 notes

| # | What you said | What was built | Status |
|---|---|---|---|
| F29 | Action bar, your cards and the table almost overlap: table a little higher | Near rail stays 22 px above the bottom strip (`SAFE.railGap`), cards lifted to 20 px over the bar; from above the rail stops 60 px from the bottom | built 2026-12-23 |
| F30 | Each new round: camera back to the default view | `CameraRig` glides home whenever the hand number changes | built 2026-12-23 |
| F31 | Join/seat buttons scattered and hard to find | Welcome panel "Take a seat" (first free seat, usual buy-in); table spots "Seat N", solid gold and glowing | built 2026-12-23 |
| F32 | Host can randomise the seating order before the game | "Shuffle seats" (welcome panel + Host controls), server op `shuffleSeats`, between hands only | built 2026-12-23 |
| F33 | Next hand only when the host says Deal next hand, by default | `autoNextHand` default off | built 2026-12-23 |
| F34 | Rename to Tucker Poker | Title, top bar, home, felt logo | built 2026-12-23 |
| F35 | UI looks like an iPhone app / pro website: make it a game | Character layer: chunky outlined buttons with gloss, ALL CAPS actions, rail-framed panels with stitching, stamped gold logo and headings, glowing seats | built 2026-12-23, approved ("beautiful") |
| F36 | (S18) Keep full sharpness, 30 fps is fine; first chat hint covered a top-right badge | Resolution drop built, then removed at your request (dpr up to 2 stays); chat hint is one gold line left of the chat button; game deployed to https://poker-game.ashwinsup.workers.dev | built 2026-12-23 |
| F37 | Folded cards vanish: keep them, blacked out. Remaining board should be a button by default, auto-show and auto-deal as options. The timer runs out but the player doesn't fold | Folded cards stay dark at the seat (yours dark in the hero layer); "Show the rest" button + host option "Show the rest by itself" (off); auto-deal was already off by default; time bank default 0 so the timer checks or folds at once | built 2026-12-23 |
| F38 | Throwables need their own animation and sound (tomato should splash on them); more game emojis; more funny throwables like poop | 20 emotes, 12 throwables, each with its own flight, impact, callout and synthesized sounds; messy hits splat the target's own screen, the bomb shakes it (decision 82) | built 2026-12-23 |
| F39 | Emote tray should close after an emote; clicking outside should close the tray and other menus. Remove snowball, fish, duck, coin; add fingers crossed, drop an irrelevant emoji; add a plane that crashes on the player | Tray closes after an emote; click outside closes tray, chat, Seat menu, Ledger, Host drawer (not with unapplied settings); 4 throwables removed, 🍀 → 🤞, new crashing plane (decision 83) | built 2026-12-23 |
| F40 | The plane is not working: it should crash into some buildings, then explode on the player, with its own sounds | Towers rise in its path; it smashes into them, the tower topples and burns, the wreck explodes on the player; jet, alarm, smash and explosion sounds (decision 84) | built 2026-12-23 |
| F41 | (First real night, 2026-12-26) Check and fold share one box: if someone raises, my check becomes a fold. Small blind sees check/fold too | Separate pre-moves: Fold, Check, Call any. Check only ever checks: a bet clears the tick and you decide. Check isn't offered while there is something to call (small blind before the flop) | built 2026-12-26 |
| F42 | Clicking an emote just as my turn comes hits Check or Call | Emote button and tray moved to the bottom-left corner; action buttons ignore clicks for their first 0.35 s | built 2026-12-26 |
| F43 | Show on the name how many times someone rebought | Coral "RE 2" tag on the seat pod; sitting back down after busting counts too | built 2026-12-26 |
| F44 | Ledger mistakes, people missing; show who gives how much to whom, in Indian rupees | Fixed: chips in the pot weren't counted mid-hand, rebuys after folding were wiped, mid-hand rebuys lost on leaving, over-large chip removals mis-recorded. Amounts in ₹ with a host rate (1 chip = ₹), "Who pays whom" list | built 2026-12-26 |
| F45 | Host should set the chip value and how often people can emote and throw; throw by clicking the item, then the player at the table (no name list) | Host settings "1 chip = ₹", "Wait between throws" (5 s), "Wait between emotes" (2 s), 0 = no limit; pick a throwable and it becomes your mouse pointer, click a glowing seat to throw, Esc or a click elsewhere cancels | built 2026-12-26 |
| F46 | The plane spins around; it should fly and hit the buildings, one kamikaze blast | Towers now stand at the target; a drawn prop plane flies a smooth curve nose first into them, big particle fireball, towers collapse, two more blasts (decision 87) | built 2026-12-26 |
| F47 | New emotes: LG TV (rainbow pours into a TV, bursts into sparkles) and a dab for after a cold play; better emote sounds, and a short sound for every emote | Both drawn and animated, in a "Showstoppers" row of the tray; every emote has its own sound and move; emotes and throws use real CC0 recordings (decision 87) | built 2026-12-26 |
| F48 | Refine the UI: more character, better look and feel | Casino carpet under the table, action stickers on the pods, stamped winner banner with rays and gold sparkles, new emote tray, own icons, aces on the home card, funny lines, button clicks (decision 88) | built 2026-12-26 |
| F49 | No separate "Showstoppers": dab and LG TV are just emotes. No light streaks behind emotes. Chat and emote buttons close to the centre and never moving | One emote grid; the sunburst is gone; chat and emote buttons flank a fixed-width middle, same pixel whatever the bar shows (decision 89) | built 2026-12-26 |
| F50 | Chips more beautiful, clearly visible, accurate, not cutting into the table | Chips 40% bigger, coloured inlays with big values, 8 edge inserts; stacks stand in rows of two that follow the table's curve, never in the rail; your own stack and bet no longer hide under your cards; the pot label sits in front of the pot (decision 89) | built 2026-12-26 |
| F51 | The view from above at the reveal should show all the cards better | Closer camera (pods move onto the rail), hands 30% bigger, no grey haze or glow over the cards (decision 89) | built 2026-12-26 |
| F52 | Chips look like paper with the numbers on them; make them realistic | Moulded clay chips: solid colour, raised rim and sunken middle that catch the light, edge inserts, a small foil spade, no numbers (decision 90) | built 2026-12-26 |
| F53 | My own chips are too near the middle; put them close to the edge, near me (the others are fine) | Your stack stands by the rail right above your name, at every table size | built 2026-12-26 |
