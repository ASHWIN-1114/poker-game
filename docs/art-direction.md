# Art direction v2: "The Velvet Room, after hours"

> **Status:** Agreed direction (2026-12-21); locked for good after the plan 1.6 vertical slice. Replaces v1
> (procedural sphere/capsule characters). Every 3D asset, material, light, UI token, animation, and sound
> follows this page.

## 1. The idea in one line
A private card room upstairs in an old jazz club, late at night: real casino materials and warm
lamplight, with stylized, well-crafted adult characters—cozy and grounded, never flashy or neon.

**Stylized realism:** believable PBR surfaces (felt, walnut, oxblood leather, aged brass, clay
chips, printed stock) on slightly pushed shapes (rounder rails, thicker chips, oversized readable
cards) so the room and the characters share one cohesive world.

## 2. Hard visual & engineering rules
1. **No primitive-assembled characters:** Do not build characters from raw spheres, capsules, or
   boxes in code. Characters are sculpted, rigged `.glb` meshes with real anatomy (neck, shoulders,
   hands, clothing folds/seams).
2. **No flat single-colour materials:** Every visible surface uses PBR textures or procedural maps
   (weave, wood grain, skin tone variation, worn brass, printed card stock).
3. **Proportions:** Adult, stylized (~1:5.5 head-to-body), slightly larger hands and eyes for
   table-distance readability.
4. **Acted animation over wobble:** Weight shifts, glances, chip slides, and card tosses driven by a
   shared clip library—no idle bobbing loops replacing real poses.
5. **Single source of truth for colours:** All scene and UI colours come from one theme token file
   (`apps/client/src/scene/theme.ts` and CSS variables). No scattered hex literals.
6. **Fail-safe assets:** If a `.glb` prop or character fails to load, render a clean styled
   placeholder silhouette—never crash the table or block gameplay.

## 3. Mood & lighting
- **Balanced mid-tones:** Warm, cozy, and slightly glamorous. The table is the brightest focal
  point; the surrounding room sits in soft, readable mid-tones. Never neon-loud, never pitch-black
  nightclub, never flat daylight.
- **Key light (only real-time shadow caster):** Warm pendant spot lamp directly over the table
  casting soft shadows onto felt, chips, and cards.
- **Room fill:** Baked lightmaps (static room rings only, exported from Blender) for sconces,
  back-bar glow, and window spill.
- **Rim light:** Cool, dim directional fill from the window side to separate characters from the
  background.
- **Post-processing:** AgX tone mapping; subtle bloom strictly on practical lights and brass glints;
  light vignette; gentle depth of field on the far ring only.

## 4. Palette
| Role | Colour | Hex |
|---|---|---|
| Felt | deep casino green | `#2F6E57` |
| Rail leather | oxblood | `#6B2E2A` |
| Wood | walnut | `#5A3A26` |
| Brass | aged brass | `#C8A15A` |
| Card stock / UI text | warm cream | `#F1E6D0` |
| Walls | muted wine | `#4E3036` |
| Window / night | blue slate | `#33415C` |
| Accent: your turn | amber | `#F2B54B` |
| Accent: win | soft mint | `#7FD3A8` |
| Accent: all-in / timer low | coral | `#E5584F` |

## 5. Environment & scope split (MVP vs. Polish)
Built in three concentric rings so detail falls off naturally with distance:

* **Ring 1 — The Table (MVP, sharpest):** Green felt with faint crest, stitched oxblood padded rail,
  walnut edge, brass cup holders, pendant lamp, chips, cards, dealer button.
* **Ring 2 — Around the Table (MVP):** Leather club chairs, patterned rug, minimal side tables.
* **Ring 3 — The Room Shell (MVP):** Walnut wainscoting, muted wine wallpaper, brass sconces,
  back-lit bar shelf (static bottles, instanced), tall night window, framed photos, doorway spill.
* **Ambient Life (Polish, plan 4.4, behind a quality toggle):** Ceiling fan rotation, dust motes in
  the lamp cone, window rain streaks, subtle neon flicker outside, animated bartender loop, upright
  piano/record player, coat stand. Must be cleanly toggleable off for low-end laptops or 12-seat tables.

## 6. Characters: "The Regulars"
Stylized adults from a timeless 1950s–60s card room.
- **Rig & merge contract:** One shared skeleton (two body builds) with swappable parts (head/face,
  hair, hat, outfit, accessory) merged into **1 skinned mesh per seat** at load. Shared animation
  clips across all seats.
- **Character source (decision 40, $0, CC0 only):** Quaternius Universal Base Characters (restyled)
  vs. stylized MPFB / MakeHuman humans with their CC0 clothes and hair, compared in the plan 1.6 slice;
  the winner becomes the cast. Animation from the Quaternius Universal Animation Library (CC0). Rigid
  props (hats, glasses, bow ties) modelled by `bpy` script and attached to bones. Never sculpted in code.
- **Poses / clips:** `idle`, `think` (tap/chin rub), `check` (knock), `bet` (slide chips),
  `fold` (toss & lean back), `all-in` (shove), `win` (gather pot), `lose` (slump), `away` (doze).
  Clips the library lacks are keyed in Blender on the same rig.
- **Faces:** Swapped painted eye/mouth textures plus blinks and subtle glances at the active seat.
- **Cohesive customization (F11):** Only items that belong in this room (fedora, flat cap, newsboy,
  beret, none; waistcoat, suit jacket, cardigan, dress, rolled shirt sleeves; glasses, round specs,
  bow tie, pearls, pocket square) in limited curated colours.
- **Webcam readiness:** Preserve the portrait slot above each seat for future live video.

## 7. Table pieces
- **Cards:** Thick cream stock, rounded corners, satin sheen, oversized high-contrast indices
  readable from the hero seat view; red/black default with optional four-colour deck. Back: wine
  with brass crest.
- **Chips:** Clay-composite matte face, classic edge spots, slight wear: white 1, red 5, blue 25,
  green 100, black 500, purple 1k, gold 5k. Visual stacks must always match the exact server amount.
- **Dealer button:** Cream acrylic disc with brass ring.

## 8. UI & typography
UI elements read as physical objects from the room:
- **Panels:** Dark stitched leather or warm cream card stock (menus, dialogs, ledger).
- **Action buttons:** Tactile plaques (Fold: oxblood leather, Check/Call: felt green, Raise: brass).
  Bet slider: brass rail with chip handle.
- **Seat badges:** Brass-rimmed nameplates with a glowing timer ring.
- **Typography:** `Fraunces` (headings, pot/bet numbers, nameplates) + `Inter` (body/controls),
  self-hosted.
- **Motion:** 120–250 ms eased transitions, slight overshoot on landings, animated number count-ups.
- Component specs live in `docs/ui-kit.md` (written in plan 1.7).

## 9. Sound direction
Cozy, non-fatiguing audio (full mix rules in `docs/audio.md`, written in plan 1.7):
- Recorded CC0 card and chip foley with pitch variation and polyphony caps.
- No background loop (you asked, decision 43: players talk over the table). Music is only short
  jazz cues: new hand, river, all-in, and a classy rising sax line for the win.
- Each action sounds like itself: a double knuckle knock to check, chips set down to bet.
- Separate volume sliders for effects and music cues, plus mute, persisted per device.

## 10. Asset pipeline & Claude Code boundary
Because Claude Code cannot visually sculpt organic characters or hand-paint lightmaps:
1. **Source / author externally:** Grab CC0 props/textures (Poly Haven) and character bases;
   assemble/bake static room lightmaps in Blender (scripts via `bpy` in `tools/blender/`).
2. **Optimize before commit:** Run `gltf-transform` (meshopt + KTX2/WebP, mipmapped).
3. **Wire in repo:** Claude Code handles R3F loaders, `theme.ts`, camera framing, shader tweaks,
   director animations, and fallback placeholders.
4. **Vertical slice first:** Validate **1 table + 1 rigged seat + room shell** at 60 fps before
   scaling to 12 seats and ambient props (plan 1.6).
5. **Licensing:** Every third-party asset must allow shipped web-game use (CC0 preferred; CC BY with
   credit; Mixamo runtime only, never raw downloads) and be logged in `docs/credits.md`.

## 11. Performance budget (60 fps mid-range laptop, 12 seats)
| Metric | Budget |
|---|---|
| Draw calls | ≤ 150 |
| Triangles on screen | ≤ 1.5 M |
| GPU textures | ≤ 256 MB (KTX2 / WebP, mipmapped) |
| Real-time shadows | 1 (pendant key lamp only; room is baked) |
| Per character | ≤ 20k tris, ≤ 2 materials, 1 skinned mesh, shared clips |
| Room geometry | Merged static meshes per material; instanced repeats (bottles, chairs) |
| Frame allocations | Zero per-frame GC allocations during animations (`useFrame`) |

## 12. References (lessons only, never copied art, characters or layouts)
| Reference | Lesson |
|---|---|
| Feature animation set in jazz clubs and city rooms | Stylized people in a believable, warmly lit real place |
| Stylized-realistic games with sculpted characters and painted PBR | Appealing proportions, textured materials, acted animation |
| Poker scenes in open-world westerns and spy games | How a real card room is laid out and lit; what's on the table |
| Hearthstone's tavern feel | Coziness: wood, warmth, small moving details, physical heft |
| Balatro | Big, juicy numbers and readable cards |
