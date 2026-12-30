# Penalty

A card game for two to four players. [Play the public game](https://penalty.mohinibajaj.com/).

Play against bots, pass one device around, or create a room and share its six-character code. Choose a name or play as a guest. Each turn lasts up to 30 seconds. Only the active player sees the facing card until they place it. The other players see the top cards on the table and territories.

## Offline play

Load the game once online on every device and wait for **Ready for offline play**. If you add it to your home screen, open that copy online once too. Browser storage can be cleared, so check readiness before travelling. A new build generates a versioned service worker. Only public static files are cached.

- **Same phone** works in airplane mode. Pass the device and flip to start each turn.
- **QR turns** works with separate phones in airplane mode. Start a game on one phone. At handoff, choose **Show turn QR**. The next player opens **Play Offline → QR turns → Scan a turn**, flips and plays. Keep your QR screen open to scan back on your next turn. Each code is a game save containing the full deck and most recent move. Share only with trusted players. Only the receiving phone should continue. There is no live sync, so show the final result to everyone.
- **Nearby room** uses WebRTC with no external signaling, STUN or TURN servers. Connect all devices to one local network or hotspot, keep the host open, and pair each guest separately by scanning the invitation and answer QR codes. Some networks block peer traffic. QR turns works without a local network.

During an active turn, tap the latest card on your own pile and select a highlighted destination, or drag directly. The facing card stays in hand. Central-table priority still applies.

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

The live game runs on Cloudflare Workers with static assets and D1. GitHub pushes do not deploy automatically. The database ID in the public configuration is a placeholder. Room data, player sessions and account credentials are excluded.

## Deploy an independent Cloudflare Worker

1. Run `npx wrangler login` and select the intended Cloudflare account.
2. Run `npx wrangler d1 create penalty-rooms`. Replace the all-zero database ID in `wrangler.jsonc` with the returned ID. Keep the binding named `DB`.
3. Run `npm run deploy`. This builds the assets, applies the remote migration and deploys the Worker.
4. Check the Worker URL and join a room from two devices before routing traffic to it.

An independent deployment uses its own database. Keep a custom hostname attached to only one deployment at a time.

