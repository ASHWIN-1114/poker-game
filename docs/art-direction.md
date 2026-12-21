# Art direction v3: "The Velvet Room, jackpot night"

> **Status:** Draft (2026-12-21), proven in the plan 1.6 vertical slice and locked in 1.7 once you approve
> it (Y9). Replaces v2 (realistic jazz-club room and realistic people), which you rejected after the
> first slice: realism only works if it is very polished, so the look moves to a polished cartoon.
> Every 3D asset, material, light, UI token, animation and sound follows this page.

## 1. The idea in one line
A bright, busy casino card room full of colour and light (neon, marquee bulbs, slot machines, a
glowing bar) where a table of chunky cartoon mascots plays poker. The room is believable and well
lit; the players are toys with big faces.

**Polished cartoon, not high detail:** smooth, rounded, readable shapes with clean colour and soft
plastic shading. Low triangle counts are fine; what must be high is the finish: no seams, no
pinches, good silhouettes, lively animation, juicy light.

## 2. Hard visual & engineering rules
1. **One mascot body for everyone:** every player is the same original mascot (§6), made their own by
   colour, shape, hat and accessory. Never a copy of another game's character (no visor-and-backpack
   crewmates, no jelly-bean racers); our own silhouette and details.
2. **Modelled, not assembled at runtime:** the mascot, its parts and the room are modelled, rigged and
   baked by `tools/blender/` scripts and loaded as `.glb`. The game only tints, scales and toggles them.
3. **Faces carry the emotion:** big eyes and a mouth with shape keys; every action has a face.
4. **Squash and stretch:** clips are exaggerated but smooth (wind-ups, hops, deflating), never stiff.
5. **Single source of truth for colours:** scene and UI colours come from one theme token file
   (`apps/client/src/scene/theme.ts` and CSS variables). No scattered hex literals (the slice's
   looks move there in 4.5).
6. **Fail-safe assets:** a `.glb` that fails to load shows a clean placeholder (a soft bean for a
   mascot, nothing for the room); the table always plays.

## 3. Mood & lighting
- **Colourful, balanced mid-tones:** saturated colours, but never candy-bright or blown out; the
  felt is still the calmest, most readable surface. Dark corners are not allowed.
- **Room light is baked** (Cycles, in `casino_room.py`): a soft warm ceiling glow, a pendant pool on
  the table, coloured washes from the slots, bar and signs, column up-lights.
- **Live light:** neon signs bloom and hum, marquee bulbs chase; the pendant key light is the only
  real-time shadow caster (table, chips, mascots).
- **Post-processing:** Neutral tone mapping (keeps saturated colours; AgX greyed them), bloom on
  neon, bulbs and brass glints, light vignette, gentle depth of field on the far ring.

## 4. Palette
| Role | Colour | Hex |
|---|---|---|
| Felt | casino green | `#2F6E57` |
| Rail | oxblood leather | `#6B2E2A` |
| Carpet ground | plum | `#4A1030` |
| Upper walls | deep teal | `#0A4A55` |
| Wainscot, velvet | casino red | `#8A1020` |
| Trim | gold | `#E2B04A` |
| Neon | pink, cyan, yellow, red | `#FF3399`, `#26D9FF`, `#FFCC26`, `#FF2626` |
| Card stock / UI text | warm cream | `#F1E6D0` |
| Accent: your turn | amber | `#F2B54B` |
| Accent: win | mint | `#7FD3A8` |
| Accent: all-in / timer low | coral | `#E5584F` |
| Mascot colours | 12 bright, distinct body colours (one per seat) and accents | in `theme.ts` (4.5) |

## 5. Environment & scope split (MVP vs. Polish)
Three rings, detail falling off with distance:

* **Ring 1, the table (sharpest):** green felt with the room's crest, oxblood padded rail, gold
  trim, pendant lamp, clay chips, big cards, dealer button.
* **Ring 2, around the table:** a red velvet casino stool per seat (`casino_stool.py`), the
  patterned casino carpet (plum, gold lattice, teal/magenta/orange/gold chip rosettes).
* **Ring 3, the room (`casino_room.py`):** back wall: four slot machines under a bulb-lit SLOTS
  sign, a red velvet stage with rope posts under the neon "THE VELVET ROOM" sign and card-suit
  neons, a back-lit bar with glowing bottles and stools. Left: more slots and a roulette table.
  Right: a bulb-framed JACKPOT marquee, framed giant cards, palms. Gold-trimmed columns, deco walls.
* **Ambient life (Polish, plan 4.4, behind a quality toggle):** slot screens that spin, a
  bartender mascot, sparkle particles on wins, confetti on big pots, neon that flickers on cue.

## 6. Characters: the mascots
One original mascot (`tools/blender/mascot.py`), about 0.86 m, drawn at 1.3× at the table.
- **Body:** a soft pear that sits like a bean bag, stubby arms with white cartoon mitts, short legs
  with dark round shoes. **Signature:** a poker-chip belt (accent colour, white edge inserts).
- **Face:** big oval eyes with pupils and highlights, floating brows, a mouth. Shape keys: `blink`,
  `brow_angry`, `brow_raised`, `brow_sad`, mouths `grin`, `open`, `frown`, `smirk`, `flat` (default
  smile). It blinks every 2–5 s and chatters while talking.
- **What players change:** body colour, accent colour (belt, cap, beanie), shape (bean, tall,
  round, short), hat (none, top hat, fedora, cowboy, cap, beanie, crown, dealer visor), accessory
  (none, bow tie, sunglasses, glasses, gold chain). Later (4.5): eye and mouth styles, more hats.
- **Clips and faces:** `idle` (breathing squash), `talk` (gestures, grin), `bet` (lean in and push,
  smirk + angry brows), `fold` (flick and slump back, flat mouth), `win` (wind-up and hops with arms
  up, big grin), `lose` (deflate and droop, frown). To add in 4.5: `check` (double knock), `all-in`
  (shove), `think`, `away` (doze).
- **Rig contract:** one skeleton (root, hips, spine, head, arms, hands, legs, feet), every part
  skinned to it, so all mascots share clips. Hats and accessories are meshes in the same file.
- **Webcam readiness:** the portrait slot above each seat stays free for future live video.

## 7. Table pieces
- **Cards:** thick cream stock, rounded corners, oversized high-contrast indices readable from the
  hero seat; red/black default, optional four-colour deck. Back: wine with a gold crest.
- **Chips:** clay matte face, classic edge spots: white 1, red 5, blue 25, green 100, black 500,
  purple 1k, gold 5k. Visual stacks always match the exact server amount.
- **Dealer button:** cream disc with a gold ring.

## 8. UI & typography
UI reads as part of the casino: glossy, rounded, a little playful.
- **Panels:** dark plum glass with gold edges; cream card stock for ledgers and dialogs.
- **Action buttons:** chunky rounded buttons that press down (Fold red, Check/Call green, Raise
  gold); the bet slider is a gold rail with a chip handle.
- **Seat badges:** rounded nameplates in the player's mascot colour with a glowing timer ring.
- **Typography:** `Fraunces` (headings, pot and bet numbers, nameplates) + `Inter` (body and
  controls), self-hosted.
- **Motion:** 120–250 ms eased transitions with a slight overshoot, number count-ups.
- Component specs live in `docs/ui-kit.md` (written in plan 1.7).

## 9. Sound direction
Clean, non-fatiguing audio (full mix rules in `docs/audio.md`, written in plan 1.7):
- CC0 card and chip foley with pitch variation and polyphony caps.
- No background loop (decision 43: players talk over the table). Music is only short cues: new
  hand, river, all-in, and a rising sax line for the win.
- Each action sounds like itself: a double knuckle knock to check, chips set down to bet.
- Separate volume sliders for effects and music cues, plus mute, persisted per device.

## 10. Asset pipeline & Claude Code boundary
1. **Everything is a script:** the mascot, stool and room are built in Blender by
   `tools/blender/*.py`; Claude checks each one by rendering previews and reading the images.
2. **One command:** `npm run asset -- <name>` builds, optimises (meshopt, WebP), checks budgets
   and credits (`tools/assets/assets.json`).
3. **In the game:** Claude wires loaders, tints, shape keys, clips, shaders and fallbacks.
4. **Vertical slice first:** the table, the room and five mascots at `?slice` (plan 1.6) before the
   full cast and room go into the game (Phase 4).
5. **Licensing:** third-party assets only CC0 (CC BY with credit), logged in `docs/credits.md`.

## 11. Performance budget (60 fps mid-range laptop, 12 seats)
| Metric | Budget |
|---|---|
| Draw calls | ≤ 150 |
| Triangles on screen | ≤ 1.5 M |
| GPU textures | ≤ 256 MB (WebP or KTX2, mipmapped) |
| Real-time shadows | 1 (the pendant key light; the room is baked) |
| Per mascot | ≤ 20k tris with every part, 5 body meshes + hat + accessory, shared clips |
| Room | baked into 2 textures (2 draw calls) + neon + bulbs |
| Frame allocations | zero per-frame GC allocations during animations (`useFrame`) |

## 12. References (lessons only, never copied art, characters or layouts)
| Reference | Lesson |
|---|---|
| Party games with one customisable mascot body (Fall Guys, Among Us) | A single readable silhouette, identity from colour and hats |
| Animated toy films | Soft plastic shading, squash and stretch, faces that act |
| Casino floors and Las Vegas marquees | Neon, bulb chases, carpet patterns, slot rows, gold trim |
| Balatro | Big, juicy numbers and readable cards |
