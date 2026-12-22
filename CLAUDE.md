# poker_game

A playful, stylized 3D Texas Hold'em game for friend groups, played in the browser.
It must feel like a video game, not a website: bright, juicy, full of personality.

## Vision
- **Art direction:** stylized 3D, highly polished and fun. Not realistic, not a casino website.
  - **Brightness:** balanced mid-tones. Not candy-bright, not a dark, moody casino.
    Soft, warm lighting with readable contrast.
  - **Feel:** chunky, tactile shapes; exaggerated but smooth animation; satisfying
    "juice" (squash and stretch, particles, punchy sound, gentle camera moves).
  - **Style (chosen, v4 "Jackpot Night"):** a smooth, softly lit indigo-and-brass casino lounge (neon,
    slots, bar) with one original bean mascot for every player, customised by colour, shape, hat, outfit
    and accessory, with an expressive face and springy party-game animation. One palette, soft light, no
    facets. Match `docs/refs/v4-jackpot-night.png`; defined in `docs/art-direction.md` v4.
- **Game feel first:** every action has weight and feedback. Dealing, betting, folding,
  the river reveal, all-ins and the showdown should be moments worth watching.
- **Social:** friends trash-talking around one table. Personality, reactions, rivalries.
- **Table size:** 2–12 players at one table, plus optional spectators (cut from 15: decision 41).
  (One deck is enough: 12 × 2 hole cards + 5 board + 3 burns = 32 cards.)
- **Devices:** desktop browser is the priority. Support phones only where it costs
  desktop nothing. Never lower desktop visuals or controls to fit mobile.

## The game
- **Texas Hold'em:** 2 hole cards per player, 5 community cards (flop, turn, river),
  small and big blinds, dealer button.
- **Host control:** the host can change every setting a real home game would have
  (blinds, stacks, timers, rebuys, seat count, pause, kick, and so on).
  Propose the full list during planning and add anything a host would love.
- **Formats:** Claude proposes which (cash game, tournament, sit & go) during planning.
- **Chips:** play chips only. Real money is never handled in the app.
- **Ledger (optional):** the host can turn on a ledger that tracks buy-ins and
  cash-outs and shows who owes whom. Settling up happens outside the app.
- **Persistence:** lifetime stats and hand history per player, plus head-to-head
  rivalries and highlights. Saved between sessions.

## Non-negotiables
- **Server is the source of truth.** It shuffles (cryptographically secure RNG), deals
  and validates every action. Clients never receive other players' hole cards
  until showdown, so they can't be found in dev tools.
- **Rules live in a pure, UI-free module** with thorough tests, written before the
  3D work. Always cover:
  - side pots with several all-ins
  - split pots and odd chips
  - minimum raise and incomplete all-in raises (re-opening action)
  - heads-up blind and button order
  - moving the button when a player busts or leaves
  - every hand rank tie-break
- **Disconnects never break a hand.** A player can reconnect to the same seat, and a
  timer auto-checks or folds for anyone away.
- **Performance:** 60 fps on a mid-range laptop. Watch draw calls, texture memory
  and garbage collection during animations.
- **Joining:** players join a private room by link and pick a name. Ask me before
  adding accounts or logins.

## Planned later (don't build yet)
- **Voice and video chat.** Leave room for it: every seat has a portrait slot that can
  later show a live webcam above the player.

## Open questions (ask me during planning, don't assume)
- No-limit, pot-limit or limit betting? Or let the host choose?
- How are returning players recognized for stats without accounts?
- Where will the game be hosted, and what is the budget (free tier only)?

## Working style
- Ask me when a decision changes the design. Otherwise make the call and tell me why.
- Plan before big features (Plan mode). Build in small milestones, and end each one
  with something playable.
- Check each milestone in a real browser with Playwright, using several tabs as
  different players. Look at screenshots, not just test output. Between milestones, test
  only as much as `docs/plan.md` "How much to test" says (unit tests first, few browser runs).
- Use Context7 for library docs instead of guessing APIs.
- `docs/plan.md` is the control file: read its MARKER first in a new session. Update the task box,
  marker and session log after every finished task, and on "stop" (finish the small step or revert,
  commit, then write exactly where things stand). Decisions go in `docs/decisions.md`.
- Work goes in the **7 roadmap steps** in `docs/plan.md`. I name a step; do only that step, then close it
  by the plan's "Step rules" so a new session can start the next one from the marker alone.
- Commit to git after every working step, with clear messages.

## Commands
- `npm install`: install all workspaces (npm workspaces; no pnpm on this machine)
- `npm run dev`: room server (wrangler, :8787) + client (vite, :5173; proxies `/api` to 8787)
- `npm test`: all unit tests (vitest). One file: `npx vitest run packages/engine/test/hand.test.ts`;
  one test: add `-t "side pots"`
- `npm run asset -- <name>`: build a 3D model from `tools/assets/assets.json` (Blender + gltf-transform; runbook "Assets")
- `npm run typecheck`: typecheck every workspace. `npm run build`: client production build
- Deploy (later): `npm run build`, then `npm run deploy -w @poker/server` (serves `apps/client/dist`)

## Project map
- `packages/engine/`: pure rules (no UI, no I/O). `hand.ts` state machine, `evaluator.ts`, `view.ts` redaction
- `packages/protocol/`: zod client messages, server message types, settings, character schema/presets
- `apps/server/`: `room.ts` pure Room (all game-server logic); `index.ts` Worker + Durable Object adapter
- `apps/client/`: Vite + React + R3F client: `net/`, `state/`, `director/`, `scene/`, `hud/`, `lobby/`, `audio/`,
  `shared/`. Layer rules are in `docs/runbook.md` and enforced by `apps/client/test/architecture.test.ts`;
  only the director writes the stage. `director.test.ts` checks animated chips against the server
- `docs/`: `plan.md` (control file, read first), `feedback.md`, `decisions.md`, `design.md`,
  `runbook.md` (run/test/code map, asset scripts), `art-direction.md` (v4 look, draft until 1.7), `refs/` (your reference boards),
  `credits.md`, `shots/` (screenshots)
- `e2e/`: Playwright MCP scripts: `shots.mcp.js` (laptop sizes, quick/full), `sidepots.mcp.js`, `hud.mcp.js`, `audio.mcp.js`, `slice.mcp.js`, `multitab.mcp.js` (3 tabs)
- `.agents/skills/`, `.claude/skills/`: installed three.js agent skills (not game code)

## Keep this file lean
Keep it under 150 lines and only include what can't be learned from the code.
Detailed notes go in /docs.
