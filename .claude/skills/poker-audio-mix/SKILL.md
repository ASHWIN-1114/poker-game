---
name: poker-audio-mix
description: "Sound for this poker game: sourcing CC0 samples, the mix (effects, ambience and music buses), variation, voice limits and per-event mapping. Use when adding, replacing or tuning any game sound (plan Phase 3), or when sounds clip, grate or feel default."
---

# Poker audio mix (repo-local)

Where things are: `apps/client/src/audio/sfx.ts` (today: synthesized Web Audio placeholders behind
`play(name)`; callers stay the same when samples replace them). Plan: `docs/plan.md` Phase 3.
Stack chosen in `docs/design.md` (Howler.js + audio sprites). The director (`src/director/`) is the
only place that decides *when* a sound plays; scene/HUD code calls `play()` only for UI clicks.

## Rules
1. **CC0 only.** Log every file (pack, author, URL, licence) in `docs/credits.md` in the same commit.
   If a site blocks automated download, stop and ask (plan Y3) with the exact link.
2. **Three buses + master:** effects, ambience, music → master → a limiter (DynamicsCompressor,
   threshold about −6 dB, fast attack) so 15 players' chips never clip. Volumes per bus are saved
   per device in localStorage (task 3.4).
3. **Never the same sound twice:** 3–5 variants per event, random pick (no immediate repeat),
   random pitch ±3–6 % and gain ±1.5 dB.
4. **Voice limits:** at most ~4 simultaneous voices per event type; drop the oldest. Chip
   cascades are one "pile" sample scaled by amount, not N single clacks.
5. **Size means weight:** bet sounds pick light/medium/heavy chip samples by bet ÷ big blind;
   pot-to-winner and showdown stings scale with pot size and hand rank (`director/handTier.ts`).
6. **Layer tactile + musical** for big moments (card slap + a note in the music's key).
7. **Ambience and music duck** (−4 to −6 dB, 150 ms) under all-in, river and showdown stings.
8. Audio starts only after a user gesture (already handled in `sfx.ts`); respect the mute toggle
   everywhere, including the look test.

## Checking
Claude can't hear. After any sound change: run `npm test`, then list the event→sound map and the
loudness choices for the user and ask them to listen (plan Y4). Record what they say in
`docs/feedback.md`.
