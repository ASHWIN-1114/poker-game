# Art direction v2: "The Velvet Room, after hours"

> **Draft for your review (2026-12-21).** Built from your brief: a realistic casino vibe, a bit cozy;
> stylized characters that are properly modelled (not Roblox-like); a detailed background that feels like
> one complete place. Plan Phase 1 proves it in a vertical slice before anything is rebuilt. Until then the
> game still shows v1 (procedural characters), which this page replaces.

Every model, material, light, UI panel, animation and sound follows this page.

## The idea in one line
A private card room upstairs in an old jazz club, late at night: real casino materials and warm lamplight,
with stylized, well-crafted characters, as in a feature animation film set in a real place.

**Stylized realism:** real-world materials and a believable room, with shapes pushed a little (rounder edges,
slightly bigger cards, chips and hands) so the characters and the room meet in the middle.

## What makes it "not Roblox" (hard rules)
1. **No characters assembled from primitives** (spheres, capsules, boxes). Characters are sculpted, modelled
   meshes with real anatomy: necks, shoulders, hands with fingers, clothes with folds and seams.
2. **No flat single-colour materials.** Every surface has texture: fabric weave, skin tone variation, wood
   grain, worn brass, printed card stock.
3. **Grown-up proportions,** pushed for appeal: head about 1:5.5 of body height (not the toddler 1:2.2 of v1),
   slightly larger hands and eyes, simplified but confident planes.
4. **Animation is acted,** not wobbled: weight shifts, hands handling chips and cards, glances at the action.
5. **The room is a place,** not a backdrop: things in it have a reason to be there and some of them move.

## Mood and light
- Warm, cozy, a little glamorous. The table is the brightest thing in the room; the room sits in soft,
  readable mid-tones around it. Never neon-loud, never a dark nightclub, never flat daylight.
- **Key:** a warm pendant lamp over the table (soft-edged spot), the only real-time shadow caster.
- **Room:** lighting baked into lightmaps in Blender (sconces, back-bar shelf glow, window spill), so the
  room can be detailed and still run at 60 fps.
- **Rim:** a cool, dim fill from the window side so characters separate from the background.
- Tone mapping AgX; gentle bloom only on practical lights and brass glints; light vignette; soft depth of
  field on the far room only.

## Palette
| Role | Colour | Hex |
|---|---|---|
| Felt | deep casino green | `#2F6E57` |
| Rail leather | oxblood | `#6B2E2A` |
| Wood | walnut | `#5A3A26` |
| Brass | aged brass | `#C8A15A` |
| Card stock, UI text | warm cream | `#F1E6D0` |
| Walls | muted wine | `#4E3036` |
| Window, night | blue slate | `#33415C` |
| Accent: your turn | amber | `#F2B54B` |
| Accent: win | soft mint | `#7FD3A8` |
| Accent: all-in, timer low | coral | `#E5584F` |

## The room (one complete environment)
Built in three rings, with detail falling off with distance:
1. **The table** (sharpest): green felt with a faint printed crest, padded oxblood rail with stitching,
   walnut edge, brass cup holders, the pendant lamp. Chips, cards and the dealer button live here.
2. **Around the table:** players' chairs (leather club chairs), side tables with drinks and ashtrays-turned-
   snack-bowls, a patterned rug, a standing lamp, a coat stand with hats.
3. **The room:** walnut wainscoting and wine wallpaper with brass sconces; a small bar with a back-lit bottle
   shelf and a bartender; a tall window with rain and blurred neon city lights; a corner with an upright
   piano and a record player; framed photos of old card nights; a doorway to the stairs with light spill.
- **Ambient life (cheap, always on):** rain streaks on the window, a neon sign flickering outside, dust in
  the lamp cone, a slow ceiling fan, the bartender's idle loop (polishing a glass), a clock.
- **Asset sources:** Poly Haven (CC0) for realistic props and materials, modelled and assembled in Blender
  (scripted where possible), everything re-lit by the same bake. Listed in `credits.md`.

## Characters: "The Regulars"
Stylized adults who'd belong in this room: card-room regulars from a timeless 1950s–60s flavour.
- **Built as:** one rigged base body (two builds) with swappable parts on the same skeleton: heads/faces,
  hair, hats, outfits, accessories. Merged into one skinned mesh per player at load (one draw call).
  **Source (decision 40, $0):** free CC0 only. Two candidates go head to head in the plan 1.6 slice:
  Quaternius Universal Base Characters (restyled) and stylized MPFB / MakeHuman humans with their CC0
  clothes and hair. Animation from the Quaternius Universal Animation Library (CC0). Rigid props (hats,
  glasses, bow ties) are modelled by script in Blender and attached to bones.
- **Seated, always:** forearms on the rail, chips and cards within reach. Animations from one shared clip
  library (Mixamo or the base's own): idle variants, think (tapping fingers, rubbing chin), check (knock),
  bet (slide chips), fold (toss and sit back), all-in (shove), win (gather the pot), lose (slump), away (doze).
  Clips the library lacks are keyed by hand in Blender on the same rig.
- **Faces:** expressions by swapping painted eye and mouth textures (cheap, readable), plus blinks and glances.
- **Customization (F11):** every item belongs in this room: fedora, flat cap, newsboy, beret, no hat;
  waistcoat, suit jacket, cardigan, dress, rolled shirt sleeves; glasses, round specs, bow tie, pearls,
  pocket square. A few colours per item. No costumes from other worlds.
- Each seat keeps the portrait slot above the character for future webcams.

## Table pieces
- **Cards:** thick cream stock, rounded corners, satin sheen, **large indices** readable from your seat;
  red/black (four-colour as an option). Back: wine with a brass crest.
- **Chips:** clay-composite, matte face, edge spots, slight wear; white 1, red 5, blue 25, green 100,
  black 500, purple 1k, gold 5k. Stacks always show the exact amount (plan 2.4).
- **Dealer button:** cream acrylic with a brass ring.

## UI: "made from the room's materials"
The UI should look like objects in the room, not a web page:
- **Panels:** dark leather with a stitched edge, or cream card stock (menus, dialogs, the ledger).
- **Action buttons:** chunky plaques with a real press: Fold in oxblood leather, Check/Call in felt green,
  Raise in brass. The bet slider is a brass rail with a chip handle.
- **Badges:** brass-rimmed nameplates; the timer is a ring of light around them.
- **Type:** Fraunces (headings, numbers, nameplates) + Inter (everything else), self-hosted.
- **Motion:** 120–250 ms, eased, a small overshoot on things that land; numbers count up.
- Details go in `docs/ui-kit.md` (plan 1.6).

## Sound
Cozy and real: card and chip foley (CC0), a soft jazz trio loop in layers (piano, brush drums, upright bass)
that builds with the pot, room tone with distant murmur, rain on the window, the odd glass clink from the bar.
Never shrill. Separate volumes for effects, ambience and music. Details in `docs/audio.md` (plan 1.6).

## Performance budget (60 fps on a mid-range laptop, 15 players)
- Draw calls ≤ 150; triangles ≤ 1.5 M on screen; GPU textures ≤ 256 MB (KTX2 / WebP, mipmapped).
- One real-time shadow (the pendant); everything else baked.
- Characters ≤ 20k triangles and ≤ 2 materials each, one skinned mesh, shared animation clips.
- Room: merged static meshes per material, LOD on far props, instanced repeats (bottles, books, chairs).
- No per-frame allocations during animations (GC budget from CLAUDE.md).

## References (lessons, never copied art, characters or layouts)
| Reference | Lesson |
|---|---|
| Feature animation set in jazz clubs and city rooms | Stylized people in a believable, warmly lit real place |
| Stylized-realistic games with sculpted characters and painted PBR (e.g. Fortnite's later look, It Takes Two) | Appealing proportions, textured materials, acted animation |
| Poker scenes in open-world westerns and spy games | How a real card room is laid out and lit; what's on the table |
| Hearthstone's tavern feel | Coziness: wood, warmth, small moving details, physical heft |
| Balatro | Big, juicy numbers and readable cards |

## Asset rules
- Third-party assets must allow use in a shipped web game: CC0 preferred; CC BY with credit; Mixamo is
  allowed inside the game but raw files are never offered for download. Every asset is listed in `credits.md`.
- Everything is re-lit by our bake and re-textured to this palette, so nothing looks pasted in.
- Models go through `gltf-transform` (meshopt + KTX2) before they ship.
