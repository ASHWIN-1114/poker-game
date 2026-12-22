# Art direction v4: "Jackpot Night"

> **Status:** Draft (2026-12-22), from your two reference boards (`docs/refs/v4-jackpot-night.png`, the one
> to match; `docs/refs/v4-late-night-lounge.png`, same layout in another palette, kept only as a layout
> reference). Proven in the plan 1.6 slice (rebuilt for v4) and locked in 1.7 once you approve it (Y9).
> Replaces v3, which you rejected because it read as **Roblox-like**: faceted shapes, flat plastic, stiff
> keyed motion, a bright room whose colours fought each other. v4 keeps v3's idea (one customisable
> cartoon mascot in a busy casino) and raises the **finish**. Every 3D asset, material, light, UI token,
> animation and sound follows this page.

## 1. The idea in one line
A cosy, glowing indigo-and-brass casino lounge at night where soft, squishy bean mascots play poker
around a chunky teal table. Everything is smooth, rounded and lit like an animated film still: one
palette, soft light, no hard edges anywhere.

**Target polish (what "done" looks like):** the left half of `v4-jackpot-night.png`. Low detail is
fine. The finish is not negotiable: smooth silhouettes, soft light and shadow, colours that belong to
one palette, motion as springy and alive as a top party game.

## 2. What made v3 look "Roblox" (and the v4 rule against each)
| v3 problem | v4 rule |
|---|---|
| Visible facets, flat-shaded rings, hard part seams | Every model is **subdivided and smooth-shaded** (Catmull-Clark level 2 at export, weighted normals); parts overlap and melt into each other; every hard edge gets a **rounded bevel** |
| Flat glossy plastic | **Soft vinyl** material: wrap diffuse, a faint fresnel rim, a soft broad highlight, a hint of subsurface warmth (§6.4) |
| Pose-to-pose keyed clips with no follow-through | **Springs everywhere** (§6.5): squash and stretch on every contact, follow-through on head, belly, hat and hands, eased blends, never a pop |
| Many saturated colours fighting (pink carpet, teal walls, red velvet, gold) | **One palette** (§4); everything is tinted toward it by one colour grade; saturation goes only on neon and accents |
| Hard lighting, one shadow, baked hot spots | **Soft light:** big soft key, image-based fill, ambient occlusion in every crevice, contact shadows under every object (§3) |

## 3. Mood & lighting
- **Night lounge, balanced mid-tones:** deep indigo surroundings, warm brass glow, the teal felt the
  brightest calm surface in the frame. Readable contrast, no black corners, nothing blown out.
- **Light layers:**
  1. **Baked room GI** (Cycles in `casino_room.py`, high samples + denoise, AO baked in): warm cove light
     along the ceiling, gold wall sconces, the ring chandelier over the table, coloured spill from slots
     and neon.
  2. **Image-based fill** for everything dynamic (mascots, chips, cards): a CC0 studio HDRI (Poly Haven
     `studio_small_09`, 1k) warmed toward brass, low intensity, so mascots get soft wrap light and
     reflections.
  3. **One warm key** from the chandelier: the only real-time shadow, soft (PCSS or VSM, wide penumbra).
  4. **Contact shadows / AO:** screen-space AO (N8AO) at low intensity so mascots sit *in* their chairs
     and chips sit *on* the felt.
  5. **Rim light:** a cool teal back rim on mascots, so the silhouette reads against the indigo room.
- **Post-processing:** Neutral tone mapping; bloom only on neon, bulbs and brass glints; a **colour-grade
  LUT** (3D LUT made from the reference, in `public/assets/grade/`) that pulls all colours into the
  palette; soft vignette; gentle depth of field on the far ring only.

## 4. Palette (from the reference; all colours live in `scene/theme.ts` + CSS variables)
| Role | Colour | Hex |
|---|---|---|
| Base: walls, rail, chairs, UI panels | Midnight indigo | `#1E194B` (lighter steps `#2A2466`, `#3A3380`) |
| Felt | deep teal | `#1F6F78` (felt pattern lines `#2B8790`) |
| Accent: cup holders, rim light, neon | Electric teal | `#06B6D4` |
| Trim: table edge, columns, frames, sconces | Golden brass | `#F59E0B` (metal `#D9A441`) |
| Accent: losses, all-in, timer low | Soft coral | `#F43F5E` |
| Accent: carpet, neon, highlights | Rich plum | `#8B5CF6` (carpet ground `#3B1D4A`, pattern `#5A2E6E`) |
| Cards, UI text, light | Warm ivory | `#FFFBEB` |
| Your turn | brass | `#F59E0B` |
| Win | teal | `#06B6D4` |
| Mascot body colours | 12 colours *inside* the palette family (golden yellow, ivory, indigo, plum, teal, coral, mint, sky, peach, lilac, lime, rose), slightly desaturated so they sit in the room | `theme.ts` |

**Rule:** a colour that isn't in this table, or a tint of it, does not go into the game.

## 5. Environment (rings; detail falls off with distance)
Layout from the reference: the table in the middle of a mid-sized lounge, the camera above the near rail.
* **Ring 1, the table:** a **rounded racetrack table** (two half-circle ends, straight sides) on two
  chunky brass-ringed pedestals; thick padded **indigo rail** with a brass inner edge; deep-teal felt with
  thin lighter line art (card boxes in the middle); **teal-lit cup holders** around the rail; a
  **dealer chip tray** and a **card shoe** at the dealer side. Chunky rounded chips, big cards.
* **Ring 2, around the table:** a **rounded pod casino chair** per seat (indigo upholstery, brass swivel
  base; it replaces the v3 stool); a deep plum carpet with a soft swirl/rosette pattern; a round
  chandelier (brass ring with warm glow) above the table.
* **Ring 3, the room (`casino_room.py`, rebuilt):** indigo walls with brass-framed deco panels and wall
  sconces; a neon **POKER** sign (teal outline, ivory text, bulb ring) on the back wall over a curved bar
  with stools and back-lit shelves; **rows of slot machines** along both sides with lit toppers and glowing
  screens; brass **lattice room dividers**; plum **booth sofas** in the back; potted palms and plants; a
  framed picture or two; a ceiling with a warm **cove light** strip.
* **Ambient life (Polish, plan 4.4, quality toggle):** slot screens spin, bulbs chase, neon flickers on
  cue, sparkles on wins, confetti on big pots, a bartender mascot.

## 6. Characters: the mascots
### 6.1 Body (our own design, not a copy)
A soft **bean**: one smooth capsule-pear body that is head and torso in one, about 0.9 m, with stubby
rounded arms and mitten hands (thumb only) and short round legs. Fully smooth (subdivided), no belt seam.
**It is not a Fall Guys bean or an Among Us crewmate:** ours keeps a **mouth and floating brows**
(theirs don't), a **lower, wider pear base** that sits like a bean bag, and a **poker-chip belly badge**
(a small chip shape, accent colour) as the signature. Checked against both games in every preview.

### 6.2 Face
Big tall-oval eyes (ivory with dark pupils and a highlight), set high and close, floating brows, a small
expressive mouth. Shape keys as in v3 (`blink`, `brow_angry/raised/sad`, `grin/open/frown/smirk/flat`)
plus `squint` and `wide`. Eye darts and blinks every 2–5 s; the pupils follow the active player.

### 6.3 Customisation (each layer one mesh, all skinned to one rig)
- **Body colour** (12, §4), **accent colour** (badge, cap, beanie bands), **shape** (bean, tall, round, short).
- **Hats:** none, crown, dealer visor, fedora, cowboy, cap (forward/back), top hat, beanie (pom-pom).
- **Outfits (new in v4):** none, dealer vest + bow tie, hoodie, knit cardigan, Hawaiian shirt (as in the
  reference's flowered yellow bean). Cloth is a separate smooth shell over the body.
- **Accessories:** none, sunglasses, glasses, gold chain, bow tie, headband.
- Later: eye and mouth styles, unlockable items (5.4).

### 6.4 Material: soft vinyl
One custom material (MeshPhysical + `onBeforeCompile`, or a small shader) shared by all mascots:
wrap-around diffuse (0.3), broad soft specular (roughness 0.45), a faint fresnel rim in teal, a touch of
warm subsurface (sheen) on the body; body and accent colours come from one vertex-colour mask + two tints,
and body, outfit, hat and accessory are merged at runtime into one skinned mesh: a mascot is **2 draw calls + 1
shadow** (decision 48).

### 6.5 Animation polish (the bar is a top party game; this is the biggest change from v3)
- **Base clips** retargeted from the CC0 **Quaternius Universal Animation Library 1 + 2** (already
  downloaded: sit idles, talk gestures, cheer, clap, defeated, thinking, wave, shrug), adapted to the bean
  rig in `mascot.py`, plus keyed poker clips: `check` (double knock), `bet` (slide chips), `raise` (push +
  lean), `all_in` (two-arm shove, bounce), `fold` (flick and slump), `win` (hops, arms up, spin on the
  chair), `lose` (deflate), `think`, `away` (doze, Zzz).
- **Runtime secondary motion** (`scene/mascotMotion.ts`, pure and unit-tested): damped springs on the
  body (squash and stretch keeps volume), head, hat, cheeks/belly jiggle and hands; every clip contact
  (knock, chip push, landing a hop) kicks the springs; breathing and a slow sway on idle; the chair
  swivels with the body.
- **Blends:** cross-fades 0.2–0.35 s with eased weights; additive look-at toward the active player; no
  pose ever snaps.
- **Timing:** anticipation before every big action, overshoot and settle after; holds long enough to read.

## 7. Table pieces
- **Cards:** thick ivory stock, rounded corners, big high-contrast indices; back in indigo with a brass
  crest. Optional four-colour deck.
- **Chips:** chunky rounded chips with bevelled edges and edge spots in palette colours (ivory 1, coral
  5, teal 25, golden 100, indigo 500, plum 1k, brass 5k). Stacks always match the server amount exactly.
- **Dealer button:** ivory disc with a brass ring.

## 8. UI & typography
- **Panels:** midnight-indigo glass with a soft brass edge and rounded corners; ivory cards for the ledger
  and dialogs.
- **Buttons:** chunky, rounded, press down with squash (Fold coral, Check/Call teal, Raise brass); the
  bet slider is a brass rail with a chip handle.
- **Seat badges:** rounded nameplates in the mascot's colour with a glowing teal timer ring.
- **Type:** a rounded display face (`Baloo 2` or `Fredoka`, self-hosted, OFL) for numbers and names +
  `Inter` for body text.
- **Motion:** 120–250 ms eased with a slight overshoot; numbers count up. Specs in `docs/ui-kit.md` (1.7).

## 9. Sound direction (unchanged from v3; details in `docs/audio.md`, 1.7)
CC0 foley with pitch variation and voice caps; no background loop (decision 43); short music cues only;
each action sounds like itself; effects and music sliders plus mute, per device.

## 10. Sources and pipeline
1. **Use pre-made CC0 assets where they fit the palette and finish,** recoloured into the palette in
   Blender; model the rest by script. Found so far:
   - Quaternius Universal Animation Library 1 + 2 (CC0, downloaded: `ual1.zip`, `ual2.zip`).
   - Poly Haven HDRI `studio_small_09` (CC0, downloaded: `downloads/hdri/`); Poly Haven / ambientCG CC0
     fabric, wood and brass textures for subtle detail (downloads/tex has some).
   - poly.pizza "House Plants set" by Isa Lousberg (CC0): plants for the room (to download in 1.6a).
   - No free CC0 stylized slot machines, casino chairs or poker tables were found (all paid/licensed), so
     those are **modelled by script** (`casino_room.py`, `casino_chair.py`; the table in code, `scene/TableV4.tsx`, decision 49).
   Every source is logged in `docs/credits.md`; only CC0 (CC-BY with credit).
2. **Everything else is a script** in `tools/blender/`; Claude renders previews (front, 3/4, close face,
   and the room from the game camera) and reads the images against the reference before export.
3. **One command:** `npm run asset -- <name>` (meshopt, WebP, budgets, credits).
4. **Check against the reference:** every slice screenshot is put next to `v4-jackpot-night.png` and
   compared on shape smoothness, light softness and palette before asking you.

## 11. Performance budget (60 fps mid-range laptop, 12 seats)
| Metric | Budget |
|---|---|
| Draw calls | ≤ 150 |
| Triangles on screen | ≤ 1.5 M |
| GPU textures | ≤ 256 MB (WebP or KTX2, mipmapped) |
| Real-time shadows | 1 soft key (the chandelier) + screen-space AO |
| Per mascot | ≤ 30k tris with every layer (built: ~11k body + ~1.6k face + ≤ 11k outfit + ≤ 2.3k hat + ≤ 3k accessory), 2 draw calls + 1 shadow, shared clips |
| Room | baked into ≤ 3 textures + neon + bulbs + slot screens |
| Frame allocations | zero per-frame GC allocations during animations (`useFrame`, springs) |

## 12. References (lessons only, never copied art, characters or layouts)
| Reference | Lesson |
|---|---|
| Your boards (`docs/refs/`) | The target: palette, layout, smoothness, soft light, pod chairs, racetrack table |
| Party games with one customisable bean body (Fall Guys) | Springy secondary motion, squash on every contact, identity from colour and outfits |
| Animated films | Soft vinyl shading, soft key + fill + rim, faces that act |
| Casino lounges | Neon signs, slot rows, brass trim, carpet patterns |
| Balatro | Big, juicy numbers and readable cards |
