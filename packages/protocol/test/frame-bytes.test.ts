import { Buffer } from "node:buffer";

import { describe, expect, it } from "vitest";

import { createFrameReceiver, readFrame } from "../src/index.ts";

import { joined } from "./support/bytes.ts";
import { THE_REFERENCE_DIAG, THE_REFERENCE_SAMPLE } from "./support/frames.ts";

const THE_MARGIN = Uint8Array.of(0x01, 0x02, 0x03);

const aWindowOn = (bytes: Uint8Array): Buffer =>
  Buffer.from(joined(THE_MARGIN, bytes, THE_MARGIN)).subarray(
    THE_MARGIN.length,
    THE_MARGIN.length + bytes.length,
  );

const { decoded, wire, fields } = THE_REFERENCE_SAMPLE;

const THE_FRAME = { ...fields, bytes: decoded };

describe("the bytes of an accepted frame", () => {
  it("are a plain copy of its own when it was decoded from a window on a larger Buffer", () => {
    const window = aWindowOn(decoded);
    const verdict = readFrame(window);

    expect(window).toStrictEqual(aWindowOn(decoded));

    window.fill(0xee);

    expect(verdict).toStrictEqual({ outcome: "accepted", frame: THE_FRAME });
  });

  it("are a plain copy of its own when it came through the stream in Buffers that are used again", () => {
    const { push } = createFrameReceiver();
    const buffer = Buffer.from(joined(wire, wire.subarray(0, 20)));
    const first = push(buffer);

    expect(buffer).toStrictEqual(Buffer.from(joined(wire, wire.subarray(0, 20))));

    buffer.fill(0xee);
    const second = push(Buffer.from(wire.subarray(20)));

    push(THE_REFERENCE_DIAG.wire);

    expect([...first, ...second]).toStrictEqual([
      { outcome: "accepted", offset: 0, length: 45, frame: THE_FRAME },
      { outcome: "accepted", offset: 46, length: 45, frame: THE_FRAME },
    ]);
  });
});
