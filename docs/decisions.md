# Decisions

Newest last. Each entry: decision, why, and who made it (you = user, Claude = proposed).

| # | Decision | Why | By |
|---|---|---|---|
| 1 | Betting: host chooses NL / PL / Limit | Flexibility for different crews; cost is confined to the tested rules module | you |
| 2 | Identity: crew + name + 4-digit PIN, remembered per device | Stats survive device changes without accounts or emails | you |
| 3 | Hosting: Cloudflare Workers + Durable Objects free plan; local fallback via `wrangler dev` + `cloudflared` quick tunnel | Free limits (100k req/day, 13,000 GB-s/day) cover ~28 room-hours/day; same code runs locally if limits change | you (free) + Claude (stack) |
| 4 | Design table around 8 seats; support 2–15 (cap now 12: #41) | Usual crew is 7–8, sometimes 10 | you |
| 5 | Pure poker rules in v1; party modifiers later | Get the core right first | you |
| 6 | Spectators: host chooses visibility, default no hole cards | Prevents ghosting by default | you |
| 7 | Chat: bubbles + emotes + throwables; profanity filter is a host toggle (off by default) | Friend-group banter | you |
| 8 | Bots: dev/test only, host toggle | Needed to test 10–15 seats and e2e | you |
| 9 | Formats: cash game in v1; tournament later; Sit & Go is a tournament preset | Cash is how home games run; one tournament engine covers SNG | Claude |
| 10 | TypeScript monorepo with **npm workspaces**: engine, protocol, bots, client, server | Shared types end to end; npm because pnpm isn't installed and npm workspaces need nothing extra | Claude |
| 11 | Client: Vite + React + R3F + drei + Zustand; per-frame motion in `useFrame`, sequences with GSAP | React for HUD, R3F for scene, imperative animation keeps 60 fps | Claude |
| 12 | Hole-card redaction via engine `viewFor()`, tested; full state never leaves the room object | Non-negotiable: no peeking in dev tools | Claude |
| 13 | Art direction: **The Velvet Room** (realistic members-club card room + chunky stylized characters), one theme only; look test deleted (**reopened by #31**) | You asked for one balanced, casino-like style and to master the game first | you |
| 14 | Look-test shortlist from 10 image-gen prompts: 1970s Game Show, Hand-Painted Tavern, Layered Papercraft, Comic Cel-Shaded, Retro-Future Space Lounge. Toybox dropped | You preferred these after generating images | you |
| 15 | Look test: 4 places (keys 1–4) + comic shading as a toggle layered on any place (key C), not a separate scene | Comic is a rendering style, not a setting; 8 looks for the price of 4 scenes | Claude |
| 16 | Look test pins three 0.186, fiber 9.8, drei 10.7, @react-three/postprocessing 3; @types/three 0.187 to match drei's deps | One copy of three's types; versions the installed three.js skills were checked against | Claude |
| 17 | Look test uses plain meshes (~350–460 draw calls). Real table (M1) must use instancing and a card atlas to get under ~100 | Fine for picking a style, not for the 60 fps budget | Claude |
| 18 | Simplified moving button: next dealt-in seat clockwise from the previous button seat | Common in home-game software; no dead-button bookkeeping | Claude |
| 19 | Room logic is a pure class with injected clock/sockets/shuffle; the Durable Object is a thin adapter | Same code is unit-tested in Node and runs in Cloudflare | Claude |
| 20 | New seated players are dealt in next hand without posting; busted players sit out until rebuy | Simple and friendly for home games; can become a host option later | Claude |
| 21 | Two players can't have an identical character; names get a number suffix if taken | "Each person has a different character" | Claude |
| 22 | Characters are procedural (built in code); real-world surfaces use CC0 Poly Haven textures + HDR (**characters part replaced by #39**) | Characters stay customizable and match the room's lighting; textures add realism | Claude |
| 23 | zod 4 for message validation; Fontsource for self-hosted fonts | One validator version; no runtime font requests | Claude |
| 24 | Client animation = director + stage: server batches are played into a display "stage" with timing, then snapped to the server view | Moments are watchable, yet the table always ends exactly in sync with the server | Claude |
| 25 | Camera pulled back (fov 30, ~7 m) so 9–15 seats fit at 16:10; your seat is always at the bottom and has no body (camera sits there) | The 40° close hero view put neighbours' characters across the HUD | Claude |
| 26 | Cards and chips are single InstancedMeshes; static room and character parts are merged per material at mount (`StaticMerge`) | Draw calls from ~320 to ~116 with 3 players | Claude |
| 27 | Room link is `?room=CODE` (no SPA routing needed on Workers static assets) | Works with plain static hosting | Claude |
| 28 | Placeholder sounds are synthesized with Web Audio until CC0 samples are added | Feedback on every action now; same `play()` API later | Claude |
| 29 | Near-side seats show their badge below the character, far-side seats above the head | Badges never cover the felt or your cards | Claude |
| 30 | `docs/plan.md` is the single control file (marker, tasks, needs-you, session log); design moved to `design.md`, handoff to `runbook.md`, feedback to `feedback.md` | Any session can resume from one file; stopping is never abrupt | you |
| 31 | Velvet Room art direction reopened; the new look is chosen in plan Phase 1 | Look read as generic and Roblox-like | you |
| 32 | Readability, timing and chip fixes (Phase 2) and sound (Phase 3) go before the restyle | They don't depend on style and carry over to the new look; they fill time while you choose | Claude |
| 33 | Camera is fitted per screen size (`scene/framing.ts`): fixed 47° pitch and fov 30, distance and shift solved exactly so the rail and every badge land in HUD-safe zones. Bottom corners belong to near-side badges (chat/emotes must collapse there); badges above the action bar must clear it | The table fills the frame at every aspect ratio instead of a fixed camera that wasted half of 1920×1080; replaces the fixed ~7 m camera of decision 25 | Claude |
| 34 | plan.md split into "Road to M1" (Phases 0–6, detailed tasks) and "After M1" (Phases 7–12, one row each, broken down when reached); look-references.md merged into look-directions.md | One clear answer to "what's left before the first playable version"; fewer files to keep in sync | Claude |
| 35 | The bottom of the screen is one strip (chat button, two-row action bar, emote button) in a 560 × 92 px rectangle; seat options move to a top-bar Seat menu; badges are one line under the stack (≤ 112 × 64 px). Fill floor: ≥ 60% of the width up to 10 seats, ≥ 50% at 11–15 (now ≥ 52% at 11–12: #41) | Probing bar shapes showed 8–10 seats reach 61–64% at 720p, but 15 seats stay near 52–55% whatever the bar, because the seats themselves crowd the screen; 15-seat readability comes from bigger board cards (2.3) instead | Claude |
| 36 | Your hole cards are drawn in a separate pass after the table (drei `<Hud>`, its own camera and lights, no post-processing), sized in screen pixels by `heroLayout()`; your badge becomes a nameplate across their bottom. The 3D copies stay hidden at your rail spot so a fold still tosses them into the muck | Cards can never be clipped by the rail or the camera, and stay big at every size; one function sizes them for drawing, the nameplate and the camera fit | Claude |
| 37 | Art direction v2 "The Velvet Room, after hours": a realistic, cozy casino card room (upstairs in an old jazz club), stylized modelled characters, a detailed complete room in three rings | Your brief F14; replaces the tabletop direction (F13) | you (brief) + Claude (details) |
| 38 | The A/B/C tabletop look test is deleted (code, `?look`, screenshots, look-directions.md) | You rejected all three, and the papercraft look outright | you |
| 39 | Characters are modelled and rigged meshes (one base on one skeleton, swappable parts, merged into one skinned mesh per player, shared clips); the room's lighting is baked in Blender; Blender runs from scripts in `tools/blender/` | Procedural primitives read as Roblox-like (F10, F14); baking makes a detailed room affordable at 60 fps | Claude (source: Y2) |
| 40 | Characters: $0, CC0 only. Quaternius Universal Base Characters vs MPFB (MakeHuman) stylized humans, compared in the 1.6 slice; animation from the Quaternius Universal Animation Library (CC0); rigid props modelled by script. AI generation (account, style drift) and paid packs are out | Free, licence-clean for a web game, one shared rig for every clip; MPFB brings CC0 clothes and hair that suit a 1950s–60s card room, Quaternius brings a cleaner stylized base | you ($0, Claude's pick) + Claude |
| 41 | Max table size 12 (was 15); `MAX_SEATS` lives in protocol | 15-handed is slow to play and crowds the screen; at 1536×864 12 seats fill 62% vs 56% at 15, at 720p 53% vs 52% (the side badges limit the zoom either way); fewer badges and bots, shorter tests. Floors: ≥ 52% fill, ≥ 40 px board cards at 11–12 seats | you asked; Claude measured |
