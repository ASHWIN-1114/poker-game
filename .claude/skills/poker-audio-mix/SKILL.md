---
name: poker-audio-mix
description: Use ONLY when modifying apps/client/src/audio/ or wiring Howler.js sound sprites, pitch jitter, polyphony caps, and pot-scaled SFX (Phase 3). Do NOT use for 3D scene, camera, HUD, engine, or server tasks.
disable-model-invocation: true
---
# Poker Audio Mix
- Use Howler.js audio sprites with slight random pitch variation and polyphony caps so all-ins never clip.
- Scale chip/stinger intensity with pot size; keep routine blinds/folds quiet.
- Support separate volume sliders (effects, ambience, music) and mute persisted per device.
