# Decisions

Newest last. Each entry: decision, why, and who made it (you = user, Claude = proposed).

| # | Decision | Why | By |
|---|---|---|---|
| 1 | Betting: host chooses NL / PL / Limit | Flexibility for different crews; cost is confined to the tested rules module | you |
| 2 | Identity: crew + name + 4-digit PIN, remembered per device | Stats survive device changes without accounts or emails | you |
| 3 | Hosting: Cloudflare Workers + Durable Objects free plan; local fallback via `wrangler dev` + `cloudflared` quick tunnel | Free limits (100k req/day, 13,000 GB-s/day) cover ~28 room-hours/day; same code runs locally if limits change | you (free) + Claude (stack) |
| 4 | Design table around 8 seats; support 2–15 | Usual crew is 7–8, sometimes 10 | you |
| 5 | Pure poker rules in v1; party modifiers later | Get the core right first | you |
| 6 | Spectators: host chooses visibility, default no hole cards | Prevents ghosting by default | you |
| 7 | Chat: bubbles + emotes + throwables; profanity filter is a host toggle (off by default) | Friend-group banter | you |
| 8 | Bots: dev/test only, host toggle | Needed to test 10–15 seats and e2e | you |
| 9 | Formats: cash game in v1; tournament later; Sit & Go is a tournament preset | Cash is how home games run; one tournament engine covers SNG | Claude |
| 10 | TypeScript monorepo with **npm workspaces**: engine, protocol, bots, client, server | Shared types end to end; npm because pnpm isn't installed and npm workspaces need nothing extra | Claude |
| 11 | Client: Vite + React + R3F + drei + Zustand; per-frame motion in `useFrame`, sequences with GSAP | React for HUD, R3F for scene, imperative animation keeps 60 fps | Claude |
| 12 | Hole-card redaction via engine `viewFor()`, tested; full state never leaves the room object | Non-negotiable: no peeking in dev tools | Claude |
| 13 | Art direction: pending Milestone 0 look test | You choose after seeing the candidates in the browser | pending |
| 14 | Look-test shortlist from 10 image-gen prompts: 1970s Game Show, Hand-Painted Tavern, Layered Papercraft, Comic Cel-Shaded, Retro-Future Space Lounge. Toybox dropped | You preferred these after generating images | you |
| 15 | Look test: 4 places (keys 1–4) + comic shading as a toggle layered on any place (key C), not a separate scene | Comic is a rendering style, not a setting; 8 looks for the price of 4 scenes | Claude |
| 16 | Look test pins three 0.186, fiber 9.8, drei 10.7, @react-three/postprocessing 3; @types/three 0.187 to match drei's deps | One copy of three's types; versions the installed three.js skills were checked against | Claude |
| 17 | Look test uses plain meshes (~350–460 draw calls). Real table (M1) must use instancing and a card atlas to get under ~100 | Fine for picking a style, not for the 60 fps budget | Claude |
