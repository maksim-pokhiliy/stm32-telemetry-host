import { describe, expect, it } from "vitest";

import { crcOf } from "../src/crc.ts";

describe("the CRC of the protocol", () => {
  it("is 0x29B1 for the nine ASCII bytes of 123456789", () => {
    expect(crcOf(new TextEncoder().encode("123456789"))).toBe(0x29b1);
  });

  it("is 0xFFFF for an empty input", () => {
    expect(crcOf(new Uint8Array())).toBe(0xffff);
  });
});
