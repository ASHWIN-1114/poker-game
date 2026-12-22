# Credits

All third-party assets are CC0 (public domain) or OFL, and adapted to the Velvet Room palette.

| Asset | Source | Licence | Used for |
|---|---|---|---|
| `assets/env/billiard_hall_1k.hdr` | Poly Haven, "Billiard Hall" | CC0 | reflections and soft ambient light |
| `assets/tex/velour_velvet_*` | Poly Haven, "Velour Velvet" | CC0 | felt surface detail (normal, roughness) |
| `assets/tex/leather_red_02_*` | Poly Haven, "Leather Red 02" | CC0 | table rail (normal, roughness) |
| `assets/tex/american_walnut_veneer_*` | Poly Haven, "American Walnut Veneer" | CC0 | table wood, panelling |
| `assets/tex/wood_floor_worn_*` | Poly Haven, "Wood Floor Worn" | CC0 | room floor |
| `assets/sfx/sfx.*` (cards, chips) | Kenney, "Casino Audio" 1.1 (kenney.nl, via opengameart.org/content/54-casino-sound-effects-cards-dice-chips) | CC0 | dealing, board cards, folds, shuffle, bets, pots |
| `assets/sfx/sfx.*` (UI) | Kenney, "Interface Sounds" 1.0 (opengameart.org/content/interface-sounds) | CC0 | clicks, timer tick, your-turn bong, emote pop |
| `assets/sfx/sfx.*` (knock, flip) | Kenney, "RPG Audio" (opengameart.org/content/50-rpg-sound-effects) | CC0 | the check double knock (wood hits, muffled), the paper flick in card flips |
| `assets/sfx/sfx.*` (music cues) | Kenney, "Music Jingles" (opengameart.org/content/85-short-music-jingles) | CC0 | the win (sax, plus pizzicato for big pots), new-hand, river and all-in cues |
| `assets/models/wine_bottles.glb` | Poly Haven, "Wine Bottles 01" (Rico Cilliers, Jurita Burger; polyhaven.com/a/wine_bottles_01) | CC0 | bottles on the back-bar shelf |
| `assets/models/mascot.glb` | Modelled and rigged by `tools/blender/mascot.py`; seated idle, talk, nod and head-shake retargeted from the Quaternius Universal Animation Library 1 + 2 (quaternius.com, CC0; other clips keyed by the script) | CC0 | the table mascot v4: body, face, hats, outfits, accessories and clips |
| `assets/models/casino_room.glb` | Built and light-baked by `tools/blender/casino_room.py`; potted plants from poly.pizza by Isa Lousberg (CC0) (the neon lettering is Blender's built-in font, DejaVu Sans, Bitstream Vera licence) | CC0 | the casino card room |
| `assets/models/casino_stool.glb` | Made by `tools/blender/casino_stool.py` (no sources) | CC0 | the mascots' stools |
| Inter, Fraunces fonts | Fontsource (npm), Google Fonts | OFL 1.1 | UI and table typography |

Paths are relative to `apps/client/public/`. Audio is rebuilt from the downloads by `tools/blender/audio_prep.py`
(trimmed, levelled, packed into one sprite). Models are built by `npm run asset` from `tools/assets/assets.json`,
which refuses any asset without its line here. Licences were read on each file's page: CC0 only.
