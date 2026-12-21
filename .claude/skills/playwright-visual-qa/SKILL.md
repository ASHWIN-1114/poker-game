---
name: playwright-visual-qa
description: Use ONLY when running Playwright multi-tab browser checks (e2e/multitab.mcp.js) or inspecting screenshots across 1280x720 to 1920x1200 viewports. Do NOT use for unit tests or editing game rules.
---
# Playwright Visual QA
- Test 3, 8, and 15 players at 1280x720, 1366x768, 1536x864, 1920x1080, and 1920x1200.
- Verify: hero cards never clipped, board cards readable, exact chip totals, no HUD/emote button overlap, zero WebGL/console errors.
- Close extra browser contexts after capture; read screenshots instead of relying only on logs.
