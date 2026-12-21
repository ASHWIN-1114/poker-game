# Art direction: "The Velvet Room"

> **Under review (2026-12-21).** You found this look generic and Roblox-like; plan.md Phase 1 picks a
> new direction and replaces this page. Until then it still describes what's built.

**v1.** One style for the whole game. Every model, material, UI panel, animation and sound
follows this page. Other styles may come later as optional themes, not now.

## The idea in one line
A private card room in an old members' club: real casino materials and proportions, lit like
a film set, with chunky stylized characters that belong in it.

Think of it as a real place built in miniature. Realistic surfaces (felt, walnut, leather, brass,
clay chips) on slightly exaggerated shapes (thicker rails, rounder edges, bigger chips and cards),
so the realism and the cartoon meet in the middle.

## Mood
- Warm, calm, a bit glamorous. The table is the brightest thing in the room.
- **Balanced light:** one warm pool of light over the table, the room around it in soft mid-tones.
  Never neon, never a dark nightclub, never flat daylight.
- Quiet confidence: drama comes from animation and sound at big moments, not from constant effects.

## Palette
| Role | Colour | Hex |
|---|---|---|
| Felt | casino green | `#2F6E57` |
| Felt (lit centre) | | `#3D8569` |
| Rail leather | oxblood | `#6B2E2A` |
| Wood | walnut | `#5A3A26` |
| Brass / gold trim | | `#C8A15A` |
| Cream (cards, UI text) | | `#F1E6D0` |
| Walls | muted wine | `#4E3036` |
| Wall panelling | dark walnut | `#3B2519` |
| Accent: action / your turn | warm amber | `#F2B54B` |
| Accent: positive / win | soft mint | `#7FD3A8` |
| Accent: danger / all-in / timer low | coral red | `#E5584F` |
| UI glass | near-black plum, 80% | `#1C1418` |

## Materials (all PBR, one shared HDR environment for reflections)
- **Felt:** real fabric texture, high roughness, faint sheen at grazing angles, slightly lighter under the lamp.
- **Rail:** padded leather, stitched seam, semi-gloss.
- **Wood:** walnut with clearcoat on the table edge, matte on walls.
- **Brass:** metallic, roughness ~0.35, catches the lamp.
- **Chips:** clay-composite look: matte face, slight edge wear, classic edge spots, denomination colours
  (white 1, red 5, blue 25, green 100, black 500, purple 1k, gold 5k).
- **Cards:** thick stock with rounded corners, satin sheen, big readable indices; red/black by default,
  four-colour deck as an option.
- **Characters:** soft "vinyl and clay" skin (roughness ~0.6, subtle subsurface-like warm fill), fabric
  clothes with real texture. No hard specular highlights on faces.

## Lighting
- **Key:** large warm pendant lamp over the table (spot, soft penumbra), casting soft shadows of cards,
  chips and hands onto the felt.
- **Fill:** low-intensity HDR environment (indoor) for reflections and soft ambient.
- **Rim:** a cool, dim light from the back bar so characters separate from the background.
- **Practical lights:** wall sconces and back-bar shelf glow at low intensity; they make the room feel lived-in.
- Tone mapping: AgX. Gentle bloom only on practical lights and brass glints. Light vignette.

## Camera
- Default: seated "hero" view from your seat, about 40° down, the whole table in frame.
- Players can look around a little, but never break the world:
  - turn left/right at most about ±28°, tilt between about 30° and 62°, zoom 85–115%.
  - never below the table top, never behind walls, no panning.
  - double-click or press **V** to return to the default view.
- The game nudges the camera gently at big moments (all-in, river, showdown) and always returns.
- Shallow depth of field on the background only, so the room reads as detailed but never competes.

## The room (background)
A cosy members' card room, detailed but slightly soft-focus:
- dark walnut wainscoting, wine-coloured patterned wallpaper above, brass sconces;
- a back bar with lit shelves, bottles and glasses;
- framed paintings, a grandfather clock, heavy curtains, potted palms, leather armchairs;
- a second, unlit card table in the distance for depth;
- a patterned carpet under the table.

## Characters: "Table Folk"
Chunky, friendly people with stylized proportions (big head, small body, about 1:2.2), seated
behind the rail with forearms resting on it. Built in code from smooth shapes, so they share
the room's lighting and materials and never look pasted in.

Every player is unique and customizable:
- **Body:** slim, regular, broad; skin tone (8 tones).
- **Head shape:** round, oval, square, pear.
- **Eyes:** round, sleepy, sharp, happy; eye colour. **Brows:** soft, bold, angry, raised.
- **Mouth:** smile, smirk, flat, grin. **Extras:** freckles, blush, moustache, beard.
- **Hair:** bald, buzz, side part, curly, bun, long, mohawk, afro; hair colour.
- **Hat:** none, fedora, flat cap, beanie, cowboy, top hat, visor.
- **Outfit:** waistcoat, suit, hoodie, sweater, Hawaiian shirt; main + accent colour.
- **Accessories:** glasses, sunglasses, earrings, bow tie, necklace.
- Presets give a one-click start; no two players at a table may look identical.
- Expressions and gestures react to play: thinking (time running), bet (lean in), fold (sit back),
  all-in (push), win (cheer), lose (slump), plus emotes.
- Each seat keeps a portrait slot above the character for future webcams.

## UI
- Feels like part of the room: dark glass panels with a thin brass edge, cream text, soft shadows.
- Type: a confident serif for headings and numbers on the table (**Fraunces**), a clean sans for
  everything else (**Inter**). Self-hosted, no web font requests.
- Seat badges float above each player: name, stack, timer ring, last action.
- Your action bar sits at the bottom centre: Fold / Check-Call / Raise with presets and a slider.
- Motion: everything eases in and out (120–250 ms), with a small overshoot on things that "land".

## Sound
Real recorded card and chip sounds (CC0), soft room ambience (quiet murmur, clock tick), gentle
UI clicks. Escalates with the pot: bigger pots, heavier chips, a low swell on all-ins.
Never shrill. Volume sliders for effects, ambience and music.

## Asset rules
- Prefer our own procedural models and canvas textures, so everything matches.
- Downloaded assets must be **CC0**, adapted to this palette, and listed in `docs/credits.md`.
