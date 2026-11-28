# Captures of the reconnection experiment

Five short captures from one command line, recorded on 28 Nov 2026 for step 11 of the firmware's M6. The port is configured, read for a few seconds and closed, five times in a row, while the board keeps sending. They show what a receiver gets when it joins a stream that is already running. The rules are in [../../README.md](../../README.md), the other dumps of the milestone in [../README.md](../README.md).

## How they were recorded

The board ran the same uncommitted image as `normal-stream.bin` in the folder above: the tree of `8222a4f45c919e7f28d876216e9f16613acfd429` with uncommitted changes in `src/app.c`, `src/selftest.c`, `src/telemetry.c` and `src/telemetry.h`, image SHA-256 `007eb733fe7d4285e0595aa310a9bd76a7e5cebbf26fec1a6b469127e2723000`. `build/firmware.bin` was rewritten at 19:54:40 with that hash, and by the time fields of the frames the run of the board began at about 19:55:27. One run covers all five files: the sequence and the time fields rise from file to file. The stream is frames, so the boot mode was NORMAL. Motion conditions: not recorded.

The command line was run from the firmware repo and is taken from the shell history. Each capture is

```text
stty -F /dev/ttyACM0 115200 raw -echo cs8 -cstopb -parenb -crtscts && timeout Ns cat /dev/ttyACM0 > dumpK.bin || true
```

with the path of this folder in front of the file name. The five are joined by `&& sleep S &&`: time limits of 3, 3, 4, 2 and 3 s, pauses of 0.3, 1, 0.1 and 2 s between them. The fifth has no `|| true`.

The files had been created before this run, by `touch` and by earlier attempts, so their creation times, 19:53:53 and 19:57:12, are older than their contents. The last-write times and the time limits date the run: about 19:58:27.6 to 19:58:46.2 +02:00.

| File | Recorded | Firmware commit | How | Size and SHA-256 | What happened, in order |
|---|---|---|---|---|---|
| `dump1.bin` | 2026-11-28, last written 19:58:30.66 +02:00; 3 s requested | The uncommitted image described above, on `8222a4f` | First of the chain: `stty`, then `timeout 3s cat` | 1380 bytes, `f5389347f0c4bd36e9b1fe8545c92191f3450b78d52ee46e2680714307c8a51f` | 30 SAMPLE frames from the first byte to the last, sequence 1802 to 1831, `mpu_time_ms` 180411 to 183311. The first candidate is a complete frame with no delimiter in front of it, and the file ends on a delimiter. |
| `dump2.bin` | 2026-11-28, last written 19:58:34.06 +02:00; 3 s requested | The same | After a pause of 0.3 s: `stty`, then `timeout 3s cat` | 1406 bytes, `dc4c13b8d858d2493c92bd4432a9816523668b0259f4351978735588cf0ee6c6` | 30 SAMPLE frames from the first byte, sequence 1835 to 1864, `mpu_time_ms` 183711 to 186611. Then 26 bytes with no delimiter after them: the start of the frame with sequence 1865, cut by the end of the capture. The frames 1832 to 1834 are in neither file. |
| `dump3.bin` | 2026-11-28, last written 19:58:39.05 +02:00; 4 s requested | The same | After a pause of 1 s: `stty`, then `timeout 4s cat` | 1840 bytes, `48dd443d2257dbd6ada8a2d64e2fea696ef6795b4f8ea2fccfc0eb170af15d33` | 40 SAMPLE frames from the first byte to the last, sequence 1876 to 1915, `mpu_time_ms` 187811 to 191711. The file ends on a delimiter. The rest of frame 1865 and the frames 1866 to 1875 are in neither file. |
| `dump4.bin` | 2026-11-28, last written 19:58:41.15 +02:00; 2 s requested | The same | After a pause of 0.1 s: `stty`, then `timeout 2s cat` | 920 bytes, `14c0c01fbc3facea0f330d2e6d2f6688af25352038a8512fd25729cc75bda268` | 20 SAMPLE frames from the first byte to the last, sequence 1917 to 1936, `mpu_time_ms` 191911 to 193811. The file ends on a delimiter. Frame 1916 is in neither file. |
| `dump5.bin` | 2026-11-28, last written 19:58:46.15 +02:00; 3 s requested | The same | After a pause of 2 s: `stty`, then `timeout 3s cat` | 1381 bytes, `49f72864fe2f93e94968369607aba3eaaad02317fe2acc1518532f585a1a6806` | Begins with one byte, `0F`, that belongs to no frame. A complete SAMPLE segment follows it directly, with its delimiter at byte 46. A receiver takes the 46 bytes as one candidate: it decodes to 45 bytes and fails the CRC, `0x665D` in the field against a computed `0x6514`, and the whole candidate is discarded. Without its first byte the candidate is the valid frame with sequence 1957, `mpu_time_ms` 195911 and CRC `0x665D`; that is shown for the analysis only, and a receiver does not do it. The origin of the byte is not established. Then 29 SAMPLE frames from byte 47 to the end, sequence 1958 to 1986, `mpu_time_ms` 196011 to 198811. The file ends on a delimiter. The frames 1937 to 1956 are in neither file. |

## What the five show

- A receiver accepts 149 SAMPLE frames: 30, 30, 40, 20 and 29. Inside each file the sequence has no gap, every interval is 100 ms, the barometer time is 1 ms after the MPU time and both sensors are `VALID` in every accepted frame.
- No file holds a CALIB frame. The board emits it once after the barometer is initialised and does not repeat it (sections 7.2 and 7.3 of the specification, `docs/TELEMETRY.md` in the firmware repo), so a receiver that joins later does not get it. The compensated values of all 149 frames equal a recalculation from their raw fields with the coefficients of the reference CALIB.
- The first candidate of a capture is validated like any other. A delimiter in front of it is not needed, and it is not discarded unseen: section 8.1 of the specification collects nonzero bytes until a delimiter. `dump1.bin` to `dump4.bin` begin with a complete frame, which is accepted. `dump5.bin` begins with a candidate that fails the CRC, which is discarded.
- A capture can end inside a frame: the 26 bytes at the end of `dump2.bin` have no delimiter and are no candidate.
- By arithmetic, a frame of 46 bytes takes 4.0 ms of every 100 ms at 115200 baud, 8N1. The line is idle for the other 96 ms, so a capture that starts at a random moment usually starts between two frames.
- No file holds more of the board's time than its capture lasted. At 46 bytes per 100 ms the files hold 3.0, 3.06, 4.0, 2.0 and 3.0 s, against time limits of 3, 3, 4, 2 and 3 s. Between the last frames of neighbouring files the board's clock gives 3.3, 5.1, 2.1 and 5.0 s, and the last-write times of the files 3.40, 5.00, 2.10 and 5.00 s. What the board sent during the pauses is in no file. The captures of the afternoon behaved differently, see [../README.md](../README.md).

## What it rests on

Two independent inspections agree on the sizes, the counts of accepted frames, the sequence ranges, the absence of gaps, the intervals and the statuses, the 26 bytes at the end of `dump2.bin` and the first candidate of `dump5.bin` with both CRC values: one handed over by the author, and the reviewer's own, with a decoder written from the specification. The hashes, the time fields, the frames missing between the files, the recalculation of the compensated values and the timing are the reviewer's alone. The command line and its limits come from the shell history; nobody noted at the bench what else was done.
