---
name: playwright-visual-qa
description: "Multi-tab browser checks and screenshot passes for this poker game with the Playwright MCP: several players in isolated contexts, the five laptop sizes, and actually looking at the shots. Use after any visual, HUD, camera or animation change, and to finish any plan task (CLAUDE.md requires it)."
---

# Playwright visual QA (repo-local)

## Before
- `npm run dev` in the background (client :5173, server :8787). Wait for wrangler's "Ready".
- Load the MCP tools with ToolSearch: `browser_run_code_unsafe`, `browser_take_screenshot`.

## Scripts (paste-free: pass `filename`)
- `e2e/multitab.mcp.js`: 3 players in separate browser contexts play hands; one screenshot per
  player per result banner → `.playwright-mcp/`. Use for game-flow and sync changes.
- `e2e/shots.mcp.js`: host + bots at 3/8/15 players × 1280×720, 1366×768, 1536×864, 1920×1080,
  1920×1200; mid-hand and result shots → `OUT` (set at the top; default `docs/shots/framing`).
  15 players are set via the host panel (Seats field). Takes ~9 minutes.
- For one quick look, write a short inline snippet: new context at the size, set the
  `vr:profile` localStorage item, open `/?room=<fresh code>`, sit, add bots, start, screenshot.

## Rules
1. Each player is its **own browser context** (not just a tab) so localStorage/identity differ.
   Close stray contexts at the start; always a fresh room code.
2. **Look at the screenshots** with Read; never report a visual task done from test output alone.
   Check: nothing cut off or overlapping (badges, action bar, chat, emotes, top bar), your cards
   and the board readable, chips and labels agree.
3. "hand timeout" in `shots.mcp.js` usually means the host busted (the script calls everything),
   not a bug. Say so rather than hiding it.
4. Keep shots that document a task in `docs/shots/<task>/` and say in the plan what they show.
   Scratch shots go in the session scratchpad, not the repo.
5. The test browser has no GPU: its fps means nothing. Real fps is the user's check (plan Y6).
6. Stop the dev server you started (by task id) when done.
