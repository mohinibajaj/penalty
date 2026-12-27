# Penalty

A card game for two to four players. [Play the public game](https://penalty-card-table.mohinibajajmb5.chatgpt.site).

Play against bots, pass one device around, or create a room and share its six-character code. Choose a name or play as a guest. Each turn lasts up to 30 seconds. Only the active player sees the facing card until they place it. The other players see the top cards on the table and territories.

## Run locally

Use Node.js 24 and npm. From the repository root, run the following commands.

```sh
npm ci
npm test
npm run typecheck
npm run dev
```

Open the local URL printed by Wrangler. The dev command builds the client, applies the SQLite migration to local D1, and starts the Worker. Run it again after changing the client.

## Project structure

- `app/` contains the React table, artwork, timer, touch controls and the multiplayer API.
- `lib/` contains the rules, per-player views, drag handling and placement previews.
- `tests/` exercises gameplay, gestures, immediate feedback and private card visibility.
- `drizzle/` contains the D1 schema migration. The Worker uses the `DB` binding for rooms.
- `public/fonts/` includes the locally served fonts and their licenses.

This repository packages the game from the managed deployment with a standalone Vite entry point and Cloudflare Worker. The managed site and this repository have separate release processes. Room data, player sessions and account credentials are excluded.

## Deploy an independent Cloudflare Worker

1. Run `npx wrangler login` and select the intended Cloudflare account.
2. Run `npx wrangler d1 create penalty-rooms`. Replace the all-zero database ID in `wrangler.jsonc` with the returned ID. Keep the binding named `DB`.
3. Run `npm run deploy`. This builds the assets, applies the remote migration and deploys the Worker.
4. Check the Worker URL and join a room from two devices before routing traffic to it.

An independent deployment uses its own database. Keep a custom hostname attached to only one deployment at a time.
