# Baseline screenshots (before Phase 2), 2026-12-21

Taken with `e2e/shots.mcp.js`: one host tab (Ashwin) plus bots, at 3 and 8 players, at 1280×720,
1366×768, 1536×864 and 1920×1080. `-hand` = mid-hand (your turn where possible), `-result` = result banner.
In the 8-player runs Ashwin busted after hand #2 (the script calls everything), so the 1366, 1536 and
1920 `-hand` shots aren't at your turn.

## What they show (the "before" list for Phase 2 and 4)
| Problem | Seen in | Feedback | Task |
|---|---|---|---|
| Emote bar covers the Raise button | 1280×720 and 1366×768, both tables | F5 | 2.6 |
| Your cards are small and partly hidden behind your own badge; at 1366×768 (3p) they aren't visible at all on your turn | all sizes | F2 | 2.2 |
| Board cards are tiny: about 4% of screen width at 1920, unreadable at 1280 | all | F1 | 2.1, 2.3 |
| Lots of wasted space at 1920×1080: the table fills about half the frame, the rest is room | 1920 | F1 | 2.1 |
| Seat badges overlap characters, and the chat panel at 720p (Dot) | 1280, 1366 | F4 | 2.6 |
| The pot is a tiny pile no matter the amount (pot 40–75 shows one short stack); bets are thin stacks | all | F7 | 2.4 |
| Characters read as simple toys (tubes, capsules, flat colours); some are hard to read as people at all (Lucky Lou) | all | F10 | Phase 1, 4.4 |
| HUD looks like a generic dark web UI (rounded grey boxes, default buttons) | all | F3 | 4.5 |
| "Rebuy" is shown while you still have chips (it's a top-up); confusing next to "Sit out" | all | F3 | 2.6 |
