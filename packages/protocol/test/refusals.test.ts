import { describe, expect, it } from "vitest";

import { createFrameReceiver, readFrame } from "../src/index.ts";

import { bytesOf, joined } from "./support/bytes.ts";
import {
  aDiag,
  aFrameOf,
  aSample,
  THE_REFERENCE_SAMPLE,
  withAWrongCrc,
  withByte,
} from "./support/frames.ts";
import { theWrongAnswersOver256Values } from "./support/sweep.ts";
import { theSegmentOf, theWireOf } from "./support/wire.ts";

const SAMPLE = 0x01;

const DIAG = 0x02;

const CALIB = 0x03;

const AN_UNKNOWN_TYPE = 0x04;

const THE_ANSWERS_TO_A_KNOWN_TYPE_OF_44_BYTES = new Map([
  [SAMPLE, "accepted"],
  [DIAG, "wrong-length"],
  [CALIB, "wrong-length"],
]);

const rejected = (reason: string) => ({ outcome: "rejected", reason });

const skipped = (reason: string) => ({ outcome: "skipped", reason });

const THE_FRAMES_REFUSED_BY_BOTH_ENTRIES = [
  { frame: "no byte at all", decoded: new Uint8Array(), verdict: rejected("too-short") },
  {
    frame: "three bytes of an unsupported version",
    decoded: bytesOf("01 02 00"),
    verdict: rejected("too-short"),
  },
  {
    frame: "version 0x00 with a wrong CRC",
    decoded: withAWrongCrc(aFrameOf({ type: SAMPLE, version: 0x00, length: 44 })),
    verdict: skipped("unsupported-version"),
  },
  {
    frame: "version 0xFF with a wrong CRC, an unknown type and four bytes",
    decoded: withAWrongCrc(aFrameOf({ type: AN_UNKNOWN_TYPE, version: 0xff, length: 4 })),
    verdict: skipped("unsupported-version"),
  },
  {
    frame: "a SAMPLE with the low byte of its CRC wrong",
    decoded: withAWrongCrc(aSample(), "low"),
    verdict: rejected("crc-mismatch"),
  },
  {
    frame: "a SAMPLE with the high byte of its CRC wrong",
    decoded: withAWrongCrc(aSample(), "high"),
    verdict: rejected("crc-mismatch"),
  },
  {
    frame: "an unknown type with a wrong CRC",
    decoded: withAWrongCrc(aFrameOf({ type: AN_UNKNOWN_TYPE, length: 44 })),
    verdict: rejected("crc-mismatch"),
  },
  {
    frame: "a CALIB of a wrong length with a wrong CRC",
    decoded: withAWrongCrc(aFrameOf({ type: CALIB, length: 27 })),
    verdict: rejected("crc-mismatch"),
  },
  {
    frame: "a DIAG with a violated constraint and a wrong CRC",
    decoded: withAWrongCrc(aDiag({ mpuReady: 2 })),
    verdict: rejected("crc-mismatch"),
  },
  ...[
    [0x00, 4],
    [AN_UNKNOWN_TYPE, 28],
    [0xff, 45],
    [AN_UNKNOWN_TYPE, 46],
  ].map(([type = 0, length = 0]) => ({
    frame: `type ${type} with a right CRC in ${length} bytes`,
    decoded: aFrameOf({ type, length }),
    verdict: skipped("unknown-type"),
  })),
  ...[
    { type: SAMPLE, name: "a SAMPLE", lengths: [28, 43, 45, 46] },
    { type: DIAG, name: "a DIAG", lengths: [28, 44, 45] },
    { type: CALIB, name: "a CALIB", lengths: [27, 29, 44, 46] },
  ].flatMap(({ type, name, lengths }) =>
    lengths.map((length) => ({
      frame: `${name} of ${length} bytes, whatever its fields hold`,
      decoded: aFrameOf({ type, length }),
      verdict: rejected("wrong-length"),
    })),
  ),
  {
    frame: "a DIAG with a violated constraint",
    decoded: aDiag({ mpuReady: 2 }),
    verdict: rejected("field-constraint"),
  },
];

describe("a frame that fails a check of section 8.2", () => {
  it.each(THE_FRAMES_REFUSED_BY_BOTH_ENTRIES.map((refused) => [refused.frame, refused] as const))(
    "is refused by both entries with the reason of the first failed check: %s",
    (_frame, { decoded, verdict }) => {
      const segment = theSegmentOf(decoded);

      expect(readFrame(decoded)).toStrictEqual(verdict);
      expect(createFrameReceiver().push(theWireOf(decoded))).toStrictEqual([
        { ...verdict, offset: 0, length: segment.length },
      ]);
    },
  );
});

describe("a byte of the header, under a right CRC", () => {
  it("is an unsupported version for every value but 1", () => {
    expect(
      theWrongAnswersOver256Values(
        (version) => withByte(aSample(), 1, version),
        (version) => (version === 1 ? "accepted" : "unsupported-version"),
      ),
    ).toStrictEqual([]);
  });

  it("is an unknown type for every value but 1, 2 and 3", () => {
    expect(
      theWrongAnswersOver256Values(
        (type) => withByte(aSample(), 0, type),
        (type) => THE_ANSWERS_TO_A_KNOWN_TYPE_OF_44_BYTES.get(type) ?? "unknown-type",
      ),
    ).toStrictEqual([]);
  });
});

describe("a segment that is no COBS", () => {
  it.each([
    ["one byte past the end in its first block", "06 01 02 AA BB"],
    ["one byte past the end in a later block", "01 05 02 AA BB"],
    ["254 bytes ahead in the longest candidate", `FF ${"01 ".repeat(46)}`],
  ])("is rejected before anything else is looked at: a code byte points %s", (_broken, segment) => {
    const bytes = bytesOf(segment);

    expect(createFrameReceiver().push(joined(bytes, Uint8Array.of(0)))).toStrictEqual([
      { ...rejected("malformed-cobs"), offset: 0, length: bytes.length },
    ]);
  });
});

describe("a segment of 48 bytes", () => {
  it.each([
    { content: "a DIAG", segment: theSegmentOf(aFrameOf({ type: DIAG, length: 47 })) },
    {
      content: "an unknown type",
      segment: theSegmentOf(aFrameOf({ type: AN_UNKNOWN_TYPE, length: 47 })),
    },
    {
      content: "an unsupported version",
      segment: theSegmentOf(aFrameOf({ type: SAMPLE, version: 0x02, length: 47 })),
    },
    { content: "text", segment: new Uint8Array(48).fill(0x41) },
  ])(
    "is oversized when it holds $content, and the frame after its zero is accepted",
    ({ segment }) => {
      const stream = joined(segment, Uint8Array.of(0), THE_REFERENCE_SAMPLE.wire);

      expect(createFrameReceiver().push(stream)).toMatchObject([
        { ...rejected("oversized"), offset: 0, length: 48 },
        { outcome: "accepted", offset: 49, length: 45 },
      ]);
    },
  );
});

describe("more than 46 decoded bytes", () => {
  it.each([
    { content: "a DIAG", decoded: aFrameOf({ type: DIAG, length: 47 }) },
    { content: "an unknown type", decoded: aFrameOf({ type: AN_UNKNOWN_TYPE, length: 47 }) },
    {
      content: "an unsupported version",
      decoded: aFrameOf({ type: SAMPLE, version: 0x02, length: 47 }),
    },
  ])("are oversized for the entry for decoded frames: $content", ({ decoded }) => {
    expect(readFrame(decoded)).toStrictEqual(rejected("oversized"));
  });
});
