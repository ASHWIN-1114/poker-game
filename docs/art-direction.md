# Art direction v5: "Midnight Felt" (tabletop)

> **Status: FINAL (approved 2026-12-22, Y10; decision 53).** Replaces v1–v4 (characters, mascots,
> 3D casino rooms, Blender; all dropped in decision 52). Every table piece, light, HUD token and animation
> follows this page once approved.

## 1. The idea in one line
A premium table floating in a dark, warm void under one pool of light: the felt, the cards and the
chips are the stars. It should feel crisp and readable like Balatro and as tactile as a real table,
with every action landing with weight.

## 2. Rules
1. **Readability first.** Cards and numbers read at 1280×720 with 12 seats. Bold indices, high contrast, no blur over play.
2. **Physical pieces.** Everything has thickness, bevels, a soft contact shadow and a little gloss. No flat decals floating.
3. **One light story.** One warm overhead key, soft falloff into darkness; brass and chip edges catch it.
4. **Few colours, used loudly.** Dark neutrals + felt + brass; saturated colour only on chips, accents and buttons.
5. **Motion has weight.** Anticipation, overshoot and settle on every move (springs and tweens in `anim/`); nothing teleports.
6. **All colours in one place:** `scene/theme.ts` + CSS variables (no literals in components).

## 3. Palette (tokens)
| Token | Hex | Use |
|---|---|---|
| void | `#0B0D12` → `#1A1418` | backdrop radial gradient (cool edge, warm centre) |
| felt | `#0E5C4C` (light `#13735F`) | playing surface (host-selectable later: teal, navy `#173A6B`, wine `#5E1C2A`) |
| rail | `#1C1214` | padded leather rail |
| brass | `#D9A84E` | trim, dealer button rim, highlights |
| ivory | `#FBF6EA` | card faces, primary text |
| ink | `#16181D` | card black suits, panel base |
| coral | `#F0584A` | red suits, Fold, danger, timer < 5 s |
| mint | `#5FD3A5` | Check/Call, time bank, wins |
| gold | `#F5C04A` | Raise, pot, the winner |

## 4. Table and room
- **Table:** the current racetrack shape from `layout.ts` `TABLE` (so seat spots stay exact). Felt is a procedural
  shader: fine grain noise + soft centre-lit gradient + thin brass betting line + a faint embossed logo.
  The rail is a thick padded tube in dark leather (normal map + stitch line), with a brushed-brass inner edge.
  Built in R3F from code, no model files.
- **No room, but a floor** (decision 88): a dark wine casino carpet of diamonds with small brass suits, lit only near the
  table and lost in the dark further out. Behind it the background is a dark gradient with a soft cone of light from above (one additive mesh) and
  slow dust motes in it (one instanced draw). There's a subtle shadow pool under the table, then darkness.
- **Contact shadows:** one shadow-casting key light for cards and chips, plus cheap instanced blob shadows
  under stacks. No per-frame contact-shadow passes.

## 5. Cards and chips
- **Cards:** ivory stock with rounded corners and a tiny edge thickness; oversized bold indices (rounded font)
  with big pips; a 4-colour deck option. The back is deep navy with a brass geometric pattern and a thin
  ivory border. Dealt in an arc with a little spin; the flip squashes, snaps and overshoots. Your hand lifts
  and tilts toward the pointer on hover, with a gloss sweep.
- **Chips:** chunky clay chips (bevelled edge, 6 edge inserts, a raised rim round a sunken middle with a small foil spade; no numbers, no printed inlay) in saturated
  denominations: white, coral, blue, mint, ink, purple, gold. Stacks bounce and settle; bets slide with a
  stagger; the pot sweeps to the winner in a cascade. They stay one InstancedMesh.

## 6. Seats (no bodies)
Each seat is a **nameplate pod** pinned on the rail: a rounded pill with a monogram disc in the player's
accent colour (kept as the portrait slot for video later), the name, the stack in chunky numbers, and a
status line (last action or hand). On the player's turn the pod gets a **conic timer ring** around the
disc (gold → coral under 5 s, mint on time bank) and a soft pulsing glow. Folded pods dim and sink. A
win flashes them gold. The dealer button is a thick brass-rimmed puck that hops between seats.

## 7. HUD
- **Type:** Fredoka (bold, rounded) for numbers, buttons and titles; Inter for small text. Fraunces goes.
- **Action bar:** three chunky buttons (Fold coral, Check/Call mint, Raise gold), each with a bottom
  "depth" lip that compresses on press. Key hints sit on the buttons. Amounts count up.
- **Bet slider:** a thick track with a chip-shaped thumb and preset pills (½, ¾, Pot, All-in) that snap with a tick.
- **Panels:** dark glass (`ink` at 85%, blur, inner top highlight, 18 px radius), not thin generic borders.
  Toasts and banners pop in with a spring.
- **Lobby:** one centred card over the live table, which idles in the background.

## 8. Light and post
Warm key spot (`#FFD9A6`) with soft PCF shadows (2048), a low hemisphere fill, a cool back rim on the rail.
Generated environment (drei `Lightformer`s, rendered once) for brass and chip reflections; the 1.6 MB HDR goes.
Post: bloom on emissives only, vignette, AgX tone mapping. Depth of field goes too (it blurs far seats).

## 9. Packages
No new dependency planned: R3F, drei (Lightformer, Instances), postprocessing and our own `anim/` tweens cover it. We add
one only if it measurably helps (e.g. `three-custom-shader-material` if the felt shader gets messy).

## 10. Performance budget (60 fps mid-range laptop, 12 seats)
≤ 60 draw calls · ≤ 150k triangles · ≤ 64 MB textures · 1 shadow-casting light · DPR ≤ 2 (1.5 on a quality
toggle) · no allocations in `useFrame` · checked with `?perf`.
