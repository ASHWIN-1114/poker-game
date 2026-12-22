# Assets: Blender and 3D models

Read only for asset work (models, room bake, sounds from source). Run/test basics are in [runbook.md](runbook.md).

## Blender (asset tooling, plan 1.5)
Blender 5.3.1 is installed at `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`. Run scripts headless:
`"<path>\blender.exe" -b -P tools/blender/<script>.py -- <args>`.
- **Audio:** `tools/blender/audio_prep.py -- <downloads dir> <repo root>` rebuilds `public/assets/sfx/` and
  `src/audio/sprite.ts` from the CC0 sources (its header lists the folder layout; `docs/credits.md` the URLs).
  Uses Blender's `aud`, so no ffmpeg is needed. Add `--factory-startup`.

## Assets (3D models, plan 1.5)
`npm run asset -- <name>` (no name: all) builds one model from `tools/assets/assets.json` into
`apps/client/public/assets/models/<name>.glb`: fetch (Poly Haven API, or a local `file`) into `tools/assets/.cache/`
(gitignored) → licence + `docs/credits.md` check (it stops if the credit line is missing) → Blender
`tools/blender/prep_prop.py` (bake transforms, stand on the floor, centre, scale) → gltf-transform (dedup, prune, weld,
flatten + join, textures resized to `budget.textureSize` as WebP, meshopt) → budget check (tris, materials, texture px).
- **Add an asset:** a credits line first, then an entry: `source`, `license` (CC0 or CC-BY-4.0), `credit` (text that
  appears in the credits line), `use`, `prep` (`ground`, `center`, `scale`, `keep`), `budget`.
- **Names:** lower_snake_case, what it is (`wine_bottles`, `casino_stool`), never the source's id.
- **In the game:** `<Prop name="…" size={[w, h, d]} />` (`scene/room/Prop.tsx`): meshopt decoder, a placeholder block of
  that size while loading or if it fails. Keep props outside `<StaticMerge>` (it merges once, at mount).
- **Scripted models (look v4):**
  - `mascot` (`tools/blender/mascot.py -- <out> [UAL1 glb] [UAL2 glb]`, `"skinned": true`): a metaball body (one smooth
    skin), the face and chip badge projected onto it as decals, face shape keys, 7 hats, 4 outfits (shells cut by planes,
    each with its own badge), 5 accessories, a hand-written skin, 13 clips. With the two Quaternius UAL glbs (manifest
    args, `${DOWNLOADS}/x_ual1/...`, `x_ual2/...`) idle/talk/nod/no are retargeted; without them they are keyed.
    `MASCOT_DECIMATE` (default 0.32) sets the body density. Every mesh carries COLOR_0 + a `_MASK` (x body, y accent)
    attribute; skinned builds run `prune({ keepAttributes: true })` so `_MASK` survives.
  - `casino_room` (`tools/blender/casino_room.py -- <out> [px] [samples] [plants dir]`): the v4 lounge, baked into two
    textures; neon, sconce shades, slot screens and bulbs stay separate. `ROOM_BLEND=<file> ROOM_STOP=1` saves the
    pre-bake scene and stops (seconds) so it can be rendered from the game camera before a full bake. A full bake takes ~19 min.
    Its manifest `"simplify": { ratio, error }` runs meshopt simplify at build (167k → 68k tris); `--reuse` re-tunes it
    without rebaking. The ring chandelier is not in the bake: `scene/room/Chandelier.tsx`.
  - `casino_stool` (v3; replaced by a pod chair in plan 1.6c). `--reuse` re-optimises the last Blender build without
    rebaking (budget tuning).
  - **Previews:** Claude renders Cycles previews and reads them; scratch helpers (not in the repo): a mascot look script
    (hat/outfit/accessory/clip/frame/shape keys/view/colours), a room camera script (game/close/wide) and a PNG tiler.
- **In the game:** `scene/characters/Mascot.tsx` (one soft-vinyl material per mascot that mixes body/accent by `_mask`; body +
  outfit + hat + accessory merged into one skinned draw, the face separate for its morphs; eased cross-fades; springs from
  `anim/mascotMotion.ts`, pure and tested in `test/mascotMotion.test.ts`; contact kicks per clip in `CONTACTS`, which must
  match the frames in `mascot.py`) and `scene/room/CasinoRoom.tsx` (neon boosted for bloom, bulb chase shader on UV.x).
- **Downloads:** copies of every source download are kept in `%LOCALAPPDATA%/poker_game/downloads/` (audio packs:
  `casino`, `ui`, `rpg`, `jingles`, the `audio_prep.py` source dir; textures in `tex/`; Quaternius UAL in `x_ual1/`,
  `x_ual2/`; poly.pizza plants (CC0, Isa Lousberg) in `plants/`; Poly Haven HDRI `studio_small_09` in `hdri/`).
- **KTX2:** `--ktx2` uses GPU-compressed textures but needs `ktx` (KTX-Software 4.4+) on PATH; not on winget, so WebP
  is the default (decision 44). `BLENDER=` overrides the Blender path.
