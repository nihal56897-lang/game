# The Floor Is Disappearing

An original browser survival arena. Outlast seven AI rivals on three collapsing floors. Purple Echo Tiles trace the next four tile entries and send a destructive wave down that route.

## Development

Use Node.js 22.12 or newer with npm. Run these commands in the checkout.

```sh
npm install
npm run dev
npm run typecheck
npm run test
npm run test:e2e
npm run build
npm run preview
```

Use `npm ci` to reproduce the committed dependency lock. Browser tests use system Chromium at `/usr/bin/chromium` when available. Otherwise, install Playwright Chromium with `npx playwright install chromium` or point `FLOOR_CHROMIUM` at a local browser executable.

Deploy the contents of `dist/` to any static web root or subdirectory. The game has no backend, account system, or network dependency in the default build. Playwright runs against a dedicated Vite instance on port 4174.

## Play

Move with WASD or the arrow keys. Jump with Space, activate your held ability with E, and pause or resume with Escape. Enter starts the selected mode from the lobby. On touchscreens, use the left joystick and right-side jump and ability buttons.

- **Tournament:** Play three rounds. Points accumulate across rounds and ties are broken by wins, then latest finishing position.
- **Quick Play:** Play one round in a randomly chosen unlocked arena.
- **Endless Survival:** Keep moving as tile decay accelerates and set a local time record.
- **Daily Challenge:** Play a reproducible UTC-date arena and improve your local daily record.

Progress saves locally in the browser. In the shop, spend earned coins on characters and arenas, or equip an unlocked jump effect. To reset progress, use the confirmation in Settings.

See [Game design](GAME_DESIGN.md), [test report](TEST_REPORT.md), [asset licensing](ASSET_LICENSES.md), and [Poki submission checklist](POKI_SUBMISSION.md).

## Deploy to Render

[Open the Render Blueprint](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Fnihal56897-lang%2Fgame) and connect the GitHub repository to your Render account. Apply the Blueprint to create a Static Site from `main`. Render will install dependencies, build the game and publish `dist/`.

For manual setup, choose **New → Static Site**, select the repository and branch `main`, set the build command to `npm ci --include=dev && npm run build`, and set the publish directory to `dist`. Set `NODE_VERSION` to `22.22.0`. Keep the root directory at the repository root.
