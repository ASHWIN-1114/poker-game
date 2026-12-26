# Tucker Poker

A 3D Texas Hold'em table for playing with friends in the browser. Open a room, share the link, sit down and play. No accounts, no downloads, and play chips only.

**Play it: https://poker-game.ashwinsup.workers.dev**

![A 12-seat hand in progress](docs/images/table.jpg)

## Features

- **2 to 12 seats, plus spectators.** Friends join with a room link and a name. Bots can fill empty seats.
- **No limit, pot limit or fixed limit**, with side pots, split pots, antes and rebuys.
- **A physical-feeling table.** Cards are tossed and flipped, chips slide and stack, and the camera leans in on big all-ins and rivers.
- **Emotes, throwables and chat.** Send a reaction, or throw a tomato (or a plane) at someone's seat.
- **Host controls.** Change blinds, buy-ins, timers and table rules, pause the game, adjust chips or shuffle seats.
- **A ledger** of buy-ins and cash-outs that shows who is up or down.
- **Reconnects.** Drop out and you come back to the same seat; if your timer runs out, you check or fold.

| Showdown | Host controls |
|---|---|
| ![A showdown with the winning hand highlighted](docs/images/showdown.jpg) | ![The host controls panel](docs/images/host-controls.jpg) |

## How to play

1. Open the [live site](https://poker-game.ashwinsup.workers.dev), enter a name and create a room.
2. Copy the invite link from the top bar and send it to your friends.
3. Take a seat. As host, add bots if you want them, then start the game.

It is designed for desktop browsers.

| Key | Action |
|---|---|
| `F` | Fold |
| `C` | Check or call |
| `R` or `Enter` | Raise to the selected size |
| `↑` / `↓` | Change the raise size |
| `Enter` (when it isn't your turn) | Chat |
| `0`–`9` | Send an emote |
| `V` | Reset the camera |

## Run it locally

You need [Node.js](https://nodejs.org) 22.19 or newer (22 or 24 LTS). No Cloudflare account is needed for local play.

```sh
git clone https://github.com/ASHWIN-1114/poker-game.git
cd poker-game
npm install
npm run dev
```

Open http://localhost:5173. The game server runs on port 8787. To play as several people on one machine, open the room link in separate browser profiles or a private window.

| Command | What it does |
|---|---|
| `npm test` | Unit tests for the rules, server and client |
| `npm run typecheck` | TypeScript checks in every package |
| `npm run e2e` | Browser test: three players, two hands, hole cards stay private (needs a Chromium: `npx playwright install chromium`) |
| `npm run build` | Production build of the client |

## How it works

The server is the only source of truth. It shuffles with a cryptographic random source, deals, and validates every action. Other players' hole cards are not sent to your browser while a hand is being played.

| Folder | Contents |
|---|---|
| `packages/engine` | Poker rules and hand evaluation: pure TypeScript with no UI or I/O |
| `packages/protocol` | Messages, table settings and timing shared by client and server |
| `apps/server` | Cloudflare Worker, with one Durable Object per room, connected over WebSockets |
| `apps/client` | React and Three.js (React Three Fiber) client, built with Vite |
| `e2e` | Playwright browser checks |
| `docs` | Design notes, decisions and the project plan |

[docs/runbook.md](docs/runbook.md) has a detailed code map.

## Deploy your own

The client and server deploy together as one Cloudflare Worker.

```sh
npx wrangler login
npm run build
npm run deploy -w @poker/server
```

The Worker's name is set in `apps/server/wrangler.jsonc`. Deploying restarts open rooms, so don't do it in the middle of a game.

## Credits

Sounds are CC0 and fonts are under the SIL Open Font License. Sources are listed in [docs/credits.md](docs/credits.md).
