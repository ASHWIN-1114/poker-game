# Look directions (plan.md tasks 1.1–1.3)

Three takes on your brief (F13, the four rules and references are at the bottom of this page): **a tabletop game where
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

---

## The brief, in four rules (task 1.1)
1. **The table is the board.** It's a physical game board seen from a clear angle, the hero of the frame. The room
   around it is set dressing that never competes.
2. **Every piece is a game piece.** Cards, chips, dealer button and *the players themselves* look like
   they came out of the same box: same materials, same painted finish, same hand.
3. **Read it in one glance.** Big symbols, bold shapes, few colours with strong contrast. You never squint at the board
   or your cards.
4. **Toy charm, product polish.** Playful like a family board game, finished like a premium game.
   No primitive "made of spheres" look.

## References (lessons only, never characters, art or layouts)

| Reference | Kind | What it does well | The lesson we take |
|---|---|---|---|
| Game of Life (board game) | physical | Players are little peg people in cars: simple, charming, instantly yours | A player can be a *piece*, not a person: a simple, iconic figure with a few add-ons |
| Monopoly (classic board and tokens) | physical | Die-cast tokens with strong silhouettes; a printed board with a clear grid | Pieces with a **silhouette you can read across the table**; printed, graphic surfaces |
| Uno (cards) | physical | Huge numbers, four bold colours, black outlines; readable at arm's length | **Card faces with huge indices** and bold colour coding; UI built from the same shapes |
| Root, Everdell (digital and physical) | board games | Illustrated wooden pieces and standees; the box art and the pieces share one style | **One illustrator's hand** across pieces, board and UI |
| Wingspan (digital) | board game app | The digital version keeps the cardboard, wood and print feel; UI looks like game components | **UI as game components**: buttons are tokens, panels are cards and trays |
| Hearthstone | digital card game | The board is a physical box with toys at the corners; cards have weight and big entrances | **Physical heft** and table toys; it feels like a crafted object |
| Balatro | digital card game | Cards and numbers feel huge and juicy; a bold, limited palette; very readable | **Readability and juice**: big numbers, pops, rising pitch |
| Inscryption (table scenes) | digital | The game happens on a lit table with physical pieces and a camera that leans in | **The camera as a player sitting at the table**, leaning in at big moments |
| Fall Guys, Among Us | digital party games | Simple, lovable characters; every cosmetic is designed for that one body shape | **One base figure, cosmetics designed for it**, so every combination fits (F11) |
| Dorfromantik, Townscaper | digital | Soft, tactile miniature world; calm lighting; clean silhouettes | **Miniature lighting**: soft, warm and readable, like a model under a lamp |
| Wooden toys, designer vinyl figurines | physical | Turned wood with painted faces; glossy vinyl with crisp paint | Real-world **materials for the pieces** (painted wood, soft vinyl, printed card) |

## What's wrong today (from `docs/shots/baseline/`)
- Characters are made of plain spheres and capsules with flat colours: primitive, not designed (F10).
- The room competes with the table and wastes half the screen; the board and cards are tiny (F1).
- The UI is generic dark glass with grey buttons; nothing about it says "game piece" (F3).
- The customization mixes unrelated things (real-world outfits, random hats), so it doesn't feel like one set (F11).
