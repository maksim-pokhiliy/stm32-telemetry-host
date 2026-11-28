# Dumps

Byte streams recorded from the board's UART, kept exactly as they arrived: nothing stripped, converted or re-encoded. They are what the frame parser is tested against, what the bridge and the dashboard are developed on while the board is off, and what the dashboard replays (D-004 and D-005 in the firmware repo).

## Rules

- A dump is raw. It is recorded with the port in raw mode, and it starts and ends wherever the recording did, so its first and its last frame may be cut.
- Every dump has one row in the table of its folder's README: the file, when it was recorded, the firmware commit the board was running and what differed from that commit if the tree was not clean, how it was recorded, its size and SHA-256, and what happened on the bench, in order.
- A capture from the ST-LINK's serial port begins with bytes that are older than the capture: what the board sent after the port was last closed. On 27 Nov 2026 only 512 and 291 of them were kept, followed by a cut in the middle of a line. On 28 Nov the whole interval was kept, 5 to 46 kB with no cut. The live stream comes after. These bytes are part of the raw dump and stay in it, and a capture is placed in time by the board's own clock, not by the moment it was started. The evidence is in `m6/README.md`.
- A dump is never edited. A shortened or corrected copy is a new file, and its row names the original.
- Git stores everything under `dumps/` as binary, the notes excepted (`.gitattributes`). This machine sets `core.autocrlf=input`, and without the attribute a capture that looks like text would lose its carriage returns at commit.

## Layout

- `m6/`: recorded during the M6 milestone of the firmware, while the frame format was being built. They are the bench evidence of that milestone. A dump recorded before the format settled may be in a layout that did not survive, which is why each row names its commit.

Which dumps the parser is tested against is chosen in M7, from the ones in the final format.
