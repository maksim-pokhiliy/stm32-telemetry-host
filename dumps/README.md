# Dumps

Byte streams recorded from the board's UART, kept exactly as they arrived: nothing stripped, converted or re-encoded. They are what the frame parser is tested against, what the bridge and the dashboard are developed on while the board is off, and what the dashboard replays (D-004 and D-005 in the firmware repo).

## Rules

- A dump is raw. It is recorded with the port in raw mode, and it starts and ends wherever the recording did, so its first and its last frame may be cut.
- Every dump has one row in the table of its folder's README: the file, when it was recorded, the firmware commit the board was running and what differed from that commit if the tree was not clean, how it was recorded, its size and SHA-256, and what happened on the bench, in order.
- A capture from the ST-LINK's serial port can begin with bytes that are older than the capture. On 27 Nov 2026 two captures began with 512 and 291 bytes left over from the last time the port was open, followed by a cut in the middle of a line. On 28 Nov three captures held 9 to 28 s more of the board's time than they lasted, with no cut; the cause is not established. That evening two more captures had a break at byte 512, and five captures that each followed an `stty` call directly held no surplus. On 29 Nov a capture began with the frames that followed the last frame of the capture before it, 68 s older than the rest of the file. Such bytes are part of the raw dump and stay in it. A file name gives the requested duration and no more: what a capture holds is read from the board's own clock. The evidence is in `m6/README.md`.
- A dump is never edited. A shortened or corrected copy is a new file, and its row names the original.
- Git stores everything under `dumps/` as binary, the notes excepted (`.gitattributes`). This machine sets `core.autocrlf=input`, and without the attribute a capture that looks like text would lose its carriage returns at commit.

## Layout

- `m6/`: recorded during the M6 milestone of the firmware, while the frame format was being built. They are the bench evidence of that milestone. A dump recorded before the format settled may be in a layout that did not survive, which is why each row names its commit. `m6/stream-reconnect/` holds the five captures of one experiment, with a README and a table of its own, and `m6/step17/` the ten captures of the sensor experiments of 1 Dec 2026 in the same way.

The parser, `packages/protocol`, is tested on every dump in `m6/` and its two folders, the text captures included.
