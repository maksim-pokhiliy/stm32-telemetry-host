# Dumps of the firmware's M6

Recorded from 27 Nov 2026, while the frame format was being built. One row per file; the rules are in [../README.md](../README.md).

| File | Recorded | Firmware commit | How | Size and SHA-256 | What happened, in order |
|---|---|---|---|---|---|
| `m5-baseline-60s.bin` | 2026-11-27, 15:50:47 to 15:51:47 +02:00 by the file times; 60 s requested | `838d7eee2edc27c1ac163edfd406e83407914ea5`; the author reported a clean tree and a clean rebuild | `/dev/ttyACM0` set to 115200 baud, 8N1, raw mode, echo off, hardware flow control off; `timeout 60s cat` | 99035 bytes, `bc344d845d9fad9e4308848b84d1887b647b72860c1f793f1744b36b6f90331f` | M5 text stream, the baseline before framing. One malformed interior line: a discontinuity at byte offset 512. Its cause was not established when the capture was made, and a control capture is pending. Boot mode and motion conditions: awaiting explicit confirmation from the author. |
