# STM32 Telemetry Host

Host side of the [STM32 telemetry node](https://github.com/maksim-pokhiliy/stm32-telemetry-node): a bridge that reads telemetry frames from the board's serial port and publishes them to a managed MQTT broker, and a web dashboard that subscribes over WebSockets and plots them, replaying a recorded session while the board is off. The firmware lives in the other repo.

## Status

Phase 2 starts here: M7, the bridge, then M8, the dashboard. The firmware shipped M6, the framed telemetry stream, on 1 Dec 2026, and its M9 runs in parallel with this phase. The monorepo, its checks and the frame parser are in place, and the two applications are still bare: the bridge comes next. The repo was opened on 27 Nov 2026 as the home of the byte streams recorded from the board during M6: [dumps/](dumps/).

## Roadmap

Phase 2 of the project, after the firmware streams frames:

- [ ] M7: frame parser and serial-to-MQTT bridge, built on dumps recorded at M6
- [ ] M8: live plots in the browser, replay of a recorded session when the board is off

Phase 3, after the firmware drives a scanning rangefinder:

- [ ] M11: live map of the room in the dashboard

The bridge and the dashboard share one repo because they share the parser and the frame types.

## Contract with the firmware

The frame format is specified in the firmware repo, and that spec is the contract: the parser here is written from the spec and tested against the dumps, raw byte streams recorded from the board. A change of the format is a change in both repos, the spec first.

## Decided and not decided

Decided in the firmware repo's [decision log](https://github.com/maksim-pokhiliy/stm32-telemetry-node/blob/main/docs/DECISIONS.md):

- D-003: phase 2 is the bridge, the plots and the replay. No auth, no database, no self-run servers.
- D-004: two repos, with the frame spec on the firmware side and the dumps as fixtures on this one.
- D-005: a managed MQTT broker with a free tier. The bridge holds the only publishing credentials, the browser subscribes as a read-only user, a retained message carries the last frame, and the dashboard is replay first.

Decided for this repo on 1 Dec 2026, when phase 2 opened:

- Authorship: AI writes the code of this repo, and the author reviews every change before it lands. The firmware is hand-written and stays that way. This side is web code, the stack the author already works in, and D-004 leaves its policy to this repo.
- Language: TypeScript for the bridge and the dashboard alike, so the parser is one module that both of them use.
- Process: work runs as initiatives and steps. Each piece of work is planned as an initiative. Its notes are kept private, out of this repo, and its code lands one reviewed step at a time.
- Visibility: public, like the firmware repo. The frame spec is public there, and the dumps here are its fixtures. The author delegated this choice.
- Broker: EMQX Cloud Serverless. The author delegated this choice too.
  - The free quota is 1,000,000 session minutes, 1 GB of traffic and 1,000,000 rule actions a month.
  - Only TLS is accepted: MQTT on port 8883 and WebSockets on 8084. Every client needs a username and a password.
  - Per-user rules allow or deny publishing and subscribing by topic. That is how D-005 gets its read-only browser user.
  - HiveMQ Cloud Serverless, the other free managed broker, takes no new clusters and is retired on 31 Dec 2026.
  - Traffic is the limit to design for. The payload stays the binary frame, and a recorded session plays from the static site without the broker (D-005).

The requirements round of 1 Dec 2026 settled the rest:

- a public demo without auth;
- a static single-page app on Vite, React and TypeScript;
- a Turborepo monorepo;
- uPlot for the charts;
- Radix and Tailwind for the UI;
- Vercel for the hosting, deployed by hand from the command line;
- the MIT licence.

Two questions are still open: the topic layout with the payload envelope, and whether the attitude of the board is drawn as an indicator or as a 3D model.

## Development

The repo is a pnpm and Turborepo workspace on Node 24:

- `apps/bridge`: the bridge, a Node program that runs from its TypeScript source;
- `apps/dashboard`: the dashboard, a static site built by Vite;
- `packages/protocol`: the parser of the board's frames, which the bridge and the dashboard will share;
- `packages/eslint-config` and `packages/typescript-config`: the shared configuration.

```sh
pnpm install
pnpm browser:install
pnpm verify
```

`browser:install` downloads the headless Chromium that the dashboard's tests run in. `verify` runs every check of the code, and CI runs the same command on every pull request. `pnpm dev` serves the dashboard, and `pnpm --filter bridge start` runs the bridge.

Nothing deploys by itself. `pnpm deploy:preview` and `pnpm deploy:production` build the dashboard on this machine and upload only the result. They need the Vercel CLI, and a checkout linked once with `vercel link`.

## License

MIT
