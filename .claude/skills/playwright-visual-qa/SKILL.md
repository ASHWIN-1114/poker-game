---
name: playwright-visual-qa
description: Use ONLY when running Playwright browser checks (e2e/shots.mcp.js, sidepots.mcp.js, npm run e2e / multitab.spec.ts) or inspecting their screenshots. Do NOT use for unit tests or editing game rules.
---
# Playwright Visual QA
- First decide if a browser run is needed at all: docs/plan.md "How much to test". Rules, server and maths changes need none.
- Pick the smallest check: one size while working; `shots.mcp.js` MODE 'quick' at the end of a visual task; MODE 'full' (3/8/12 players × five sizes) plus `npm run e2e` (multitab) only at the end of a phase or milestone.
- Read the selectors and dry-run the setup before a run; never rerun a check that already passed for the same code.
- Verify: hero cards never clipped, board cards readable, exact chip totals, no HUD/emote overlap, zero console errors.
- Read the screenshots instead of relying only on logs; close extra browser contexts after capture.
