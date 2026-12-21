# Look directions (plan.md task 1.2)

Three takes on your brief (F13, rules in [look-references.md](look-references.md)): **a tabletop game where
everything is visible, every piece is from one box, readable at a glance, toy charm with product polish.**
All three share the same layout: the board fills the frame, your two cards are big in the foreground, and
the camera is a player sitting at the table.

**Open the look test:** run `npm run dev`, then open `http://localhost:5173/?look`. Keys **1 / 2 / 3** switch
direction, **H** hides the UI, and you can drag to look around a little. It's a still scene
(no game logic), meant only for judging the look. Screenshots: `docs/shots/looktest/look-A|B|C-1440x900.jpg`.
It also previews the plan 2.2 idea: your two cards are drawn in their own layer, big, and can't be cut off.

---

## A. "Peg & Paint": a painted wooden game set
*A family board game you'd keep for years: turned-wood pieces, a printed board, painted by one hand.*

- **Players:** turned-wood peg figures (rounded head, shaped body) with painted faces. Each player picks
  a paint colour and one wooden or felt add-on from the box: a top hat, beret, crown, cap, bow or scarf.
  Nothing realistic, nothing off-theme.
- **Board and table:** a printed cardboard board with a thick painted-wood frame, sitting on a real
  dining table under a warm pendant lamp. Board print: bold rings, the seat spots and the pot circle.
- **Cards:** thick cream stock, huge ink indices (Uno-sized), two-tone suits.
- **Chips:** painted wooden discs with a coloured rim and an inlaid number.
- **UI:** looks like printed game components: cream cardboard tokens with ink outlines, wooden trays,
  stamp-style labels. Type: Fraunces (headings and numbers) + Inter.
- **Palette:** cream `#F4EBDD`, ink `#2B2A33`, tomato `#E0533D`, teal `#2E8C86`, mustard `#E7B73A`,
  navy `#2F3F6B`, walnut `#6B4630`.
- **Lighting:** a warm key lamp over the table, soft shadows, a slightly dim room. Calm and cosy.
- **Risk:** the quietest of the three; drama has to come from animation and sound.

## B. "Vinyl Club": designer-toy figurines on a moulded board
*Premium collectible toys playing cards: glossy soft vinyl, crisp paint, a bold graphic board.*

- **Players:** soft vinyl "bean" figurines (one smooth head-and-body shape, dot eyes, a small mouth) with
  a thin dark outline that makes them read like a character icon. Cosmetics are moulded parts designed
  for that one body shape: beanie, visor, headphones, party crown, chef hat, shades.
- **Board and table:** a moulded plastic board with a bold printed felt (big chevrons, chunky seat
  spots), sitting inside a giant open game box. Behind it is a soft colour gradient, so the background is pure
  "game" instead of a room.
- **Cards:** white stock with a thick dark border, huge bold indices, saturated suit colours.
- **Chips:** glossy plastic chips with chunky edge stripes.
- **UI:** chunky rounded buttons with thick outlines and a drop shadow, like pressed plastic.
  Type: Fredoka (rounded, bold) + Inter.
- **Palette:** grape `#5B4BDB`, bubblegum `#FF7AA8`, mint `#3CCB9A`, sun `#FFC53D`, sky `#4FB3FF`,
  ink `#1E1B2E`, cream felt `#F3EEE6` on deep teal `#1F6F78`.
- **Lighting:** bright studio key and a big soft fill, glossy highlights. Lively, but kept to mid-tones.
- **Risk:** the loudest of the three; it needs restraint to stay "balanced, not candy-bright" (CLAUDE.md).

## C. "Pop-up Board": papercraft and printed card
*A pop-up book table: illustrated cardboard standees, punch-out tokens, layered paper scenery.*

- **Players:** illustrated cardboard standees on little stands: flat art with a thick card edge, so they
  sway and flip like real pieces. Cosmetics are printed overlays drawn in the same hand (hats, glasses,
  scarves).
- **Board and table:** a printed board with a halftone texture and a fold line, on a paper diorama:
  layered cut-paper shapes behind it (a city skyline at dusk) with a little parallax.
- **Cards:** printed paper look with a halftone tint, big indices, slightly off-register colour.
- **Chips:** punch-out cardboard tokens with a printed ring.
- **UI:** die-cut card shapes, torn-tape labels, printed ink. Type: Bricolage Grotesque (headings) + Inter.
- **Palette:** paper `#F2E9D8`, ink `#2A2622`, brick `#C4553A`, ochre `#D9A441`, slate blue `#4C6A92`,
  sage `#7FA37A`, dusk `#3D3557`.
- **Lighting:** soft and even, like a lit diorama; strong contact shadows under the standees.
- **Risk:** flat characters show emotion through pose and swap-art more than 3D animation.

---

## How the characters would be built (task 1.3)
| Direction | Build | Why |
|---|---|---|
| A Peg & Paint | Procedural turned shapes (lathe) + painted face textures | Turned wood *is* simple geometry, so code can make it look finished; cheap, fully customizable |
| B Vinyl Club | One modelled base figure (Blender, Y5) + moulded cosmetic parts, or a careful procedural bean with an outline | A smooth vinyl toy needs designed curves; the look test uses the procedural version |
| C Pop-up Board | Illustrated layered art on cut-out card (canvas or SVG), extruded edge | Art quality drives it; flat art is cheap to vary |

**My recommendation: A, borrowing B's bold, outlined UI shapes and Uno-sized cards.** It fits "tabletop game"
most literally. Its pieces can look finished in code (no outside modelling needed), it stays in balanced
mid-tones, and wooden pegs plus add-ons from one box is the clearest version of your Among Us point.
B is the strongest "video game" look but the riskiest to make look professional.
