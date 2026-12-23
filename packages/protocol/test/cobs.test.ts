import { describe, expect, it } from "vitest";

import { decodeCobs } from "../src/cobs.ts";

import { bytesOf } from "./support/bytes.ts";

const THE_LONGEST_SEGMENT = 47;

describe("the decoding of a COBS segment", () => {
  it.each([
    {
      content: "the worked exercise of section 14.1",
      segment: "01 06 A5 C0 DB 11 22",
      decoded: "00 A5 C0 DB 11 22",
    },
    { content: "zeros in a row and one at the end", segment: "02 AA 01 01", decoded: "AA 00 00" },
  ])("puts a zero between blocks and none after the last: $content", ({ segment, decoded }) => {
    expect(decodeCobs(bytesOf(segment))).toStrictEqual(bytesOf(decoded));
  });

  it("gives no bytes for a segment that is one code byte", () => {
    expect(decodeCobs(Uint8Array.of(0x01))).toStrictEqual(new Uint8Array());
  });

  it("knows no code byte 0xFF, whatever the length of the segment", () => {
    const theLengthsDecoded = Array.from(
      { length: THE_LONGEST_SEGMENT },
      (_, index) => index + 1,
    ).filter((length) => decodeCobs(new Uint8Array(length).fill(0xff)) !== undefined);

    expect(theLengthsDecoded).toStrictEqual([]);
  });

  it("leaves the segment as it was and shares no memory with it", () => {
    const segment = bytesOf("03 AA BB 02 CC");
    const decoded = decodeCobs(segment);

    expect(segment).toStrictEqual(bytesOf("03 AA BB 02 CC"));

    segment.fill(0xee);

    expect(decoded).toStrictEqual(bytesOf("AA BB 00 CC"));
  });
});
