# poker_game

A playful, stylized 3D Texas Hold'em game for friend groups (2–12 seats + spectators), in the browser.
It must feel like a video game, not a website: crisp, tactile, juicy, every action has weight. A pure tabletop:
table, cards, chips, light and HUD; **no characters, mascots, 3D rooms or Blender** (decision 52).
Look: v5 "Midnight Felt" (`docs/art-direction.md`). Desktop first; phones
only where it costs desktop nothing. Play chips only, never real money. Feature ideas live in `docs/design.md`.

## Non-negotiables
- **Server is the source of truth:** secure shuffle, deals, validates every action. Clients never get other
  players' hole cards before showdown.
- **Rules stay in `packages/engine`** (pure, no UI/I/O) with tests for side pots, splits and odd chips,
  min-raise and incomplete all-ins, heads-up order, button moves, every hand-rank tie-break.
- **Disconnects never break a hand:** same seat on reconnect; the away timer checks or folds.
- **60 fps on a mid-range laptop:** watch draw calls, texture memory and GC during animations.
- Join by room link + name. **Ask before adding accounts or logins.** Voice/video later: keep each seat's portrait slot.

## How to work (keep token use low)
- New session: read only the **MARKER** in `docs/plan.md`, then `git log -5`, `git status`. Don't read other
  docs up front; `docs/runbook.md` "Docs" says which one a task needs.
- **Work by department:** find the folder in runbook "Departments" and open only that folder's files. Use
  Grep or partial reads before opening big files; don't re-read files already read this session.
- The user names one of the 3 roadmap steps; do only that step and close it by plan.md "Step rules".
  Test only as plan.md "How much to test" says (unit tests first, few browser runs; look at screenshots).
- Ask the user when a decision changes the design; otherwise decide and say why (log it in `docs/decisions.md`).
- After each finished task: update the plan's task box, MARKER and session log, then commit. On "stop": finish
  the small step or revert, commit, write exactly where things stand.
- Use Context7 for library docs instead of guessing APIs.

## Commands
- `npm install` (npm workspaces) · `npm run dev`: server :8787 + client :5173 (proxies `/api`)
- `npm test` (vitest; one file `npx vitest run <path>`, one test `-t "name"`) · `npm run e2e` (Playwright multitab) · `npm run typecheck` · `npm run build`
- Deploy: `npm run build` then `npm run deploy -w @poker/server` → https://poker-game.ashwinsup.workers.dev (never during a game night)
