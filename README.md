# STM32 Telemetry Host

Host side of the [STM32 telemetry node](https://github.com/maksim-pokhiliy/stm32-telemetry-node): a bridge that reads telemetry frames from the board's serial port and publishes them to a managed MQTT broker, and a web dashboard that subscribes over WebSockets and plots them, replaying a recorded session while the board is off. The firmware lives in the other repo.

## Status

Not started. The repo was opened on 27 Nov 2026, while the firmware is in its M6 milestone, the framed telemetry stream, so that the byte streams recorded from the board have a home: [dumps/](dumps/). There is no code here, and none is planned before M6 ships.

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

Not decided yet: the language and the framework, the broker, the hosting of the dashboard, the licence, and how the code of this repo is authored. The firmware is hand-written; this side is web code, and its policy is decided here (D-004), which has not happened yet.
