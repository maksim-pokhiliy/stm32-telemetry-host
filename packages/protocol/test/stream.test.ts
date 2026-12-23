import { describe, expect, it } from "vitest";

import { createFrameReceiver } from "../src/index.ts";

import { joined } from "./support/bytes.ts";
import { THE_REFERENCE_CALIB, THE_REFERENCE_DIAG, THE_REFERENCE_SAMPLE } from "./support/frames.ts";

const calib = THE_REFERENCE_CALIB.wire;

const diag = THE_REFERENCE_DIAG.wire;

const sample = THE_REFERENCE_SAMPLE.wire;

describe("a receiver of the stream", () => {
  it("gives a candidate from the push that brings its zero, and none before", () => {
    const { push } = createFrameReceiver();

    expect(push(sample.subarray(0, -1))).toStrictEqual([]);
    expect(push(joined(Uint8Array.of(0), diag, calib.subarray(0, 10)))).toMatchObject([
      { offset: 0, length: 45, frame: { type: "SAMPLE" } },
      { offset: 46, length: 47, frame: { type: "DIAG" } },
    ]);
    expect(push(calib.subarray(10))).toMatchObject([
      { offset: 94, length: 29, frame: { type: "CALIB" } },
    ]);
  });

  it("says nothing of a stream that has not begun", () => {
    expect(createFrameReceiver().end()).toBeUndefined();
  });

  it("starts clean after an end that found nothing left", () => {
    const { push, end } = createFrameReceiver();

    push(sample);

    expect(end()).toBeUndefined();
    expect(push(diag)).toMatchObject([
      { outcome: "accepted", offset: 0, length: 47, frame: { type: "DIAG" } },
    ]);
  });

  it("counts the bytes of a stream beyond 65,535", () => {
    const { push, end } = createFrameReceiver();

    expect(
      push(
        joined(new Uint8Array(70_000).fill(0x41), Uint8Array.of(0), sample, diag.subarray(0, 5)),
      ),
    ).toMatchObject([
      { outcome: "rejected", reason: "oversized", offset: 0, length: 70_000 },
      { outcome: "accepted", offset: 70_001, length: 45, frame: { type: "SAMPLE" } },
    ]);
    expect(end()).toStrictEqual({ outcome: "unfinished", offset: 70_047, length: 5 });
  });

  it.each([
    { left: "a single byte", bytes: Uint8Array.of(0x41) },
    { left: "a cut frame", bytes: sample.subarray(0, 20) },
    { left: "a whole frame that lacks only its zero", bytes: sample.subarray(0, -1) },
    { left: "more than a candidate may hold", bytes: new Uint8Array(60).fill(0x41) },
  ])("reports $left as unfinished at the end and starts clean after it", ({ bytes }) => {
    const { push, end } = createFrameReceiver();

    push(joined(diag, bytes));

    expect(end()).toStrictEqual({ outcome: "unfinished", offset: 48, length: bytes.length });
    expect(push(joined(sample, bytes))).toMatchObject([
      { outcome: "accepted", offset: 0, length: 45, frame: { type: "SAMPLE" } },
    ]);
    expect(end()).toStrictEqual({ outcome: "unfinished", offset: 46, length: bytes.length });
    expect(end()).toBeUndefined();
  });

  it("shares nothing with another receiver", () => {
    const one = createFrameReceiver();
    const other = createFrameReceiver();

    one.push(sample.subarray(0, 20));
    other.push(diag.subarray(0, 30));

    expect(one.push(sample.subarray(20))).toMatchObject([
      { outcome: "accepted", offset: 0, length: 45, frame: { type: "SAMPLE" } },
    ]);
    expect(other.push(diag.subarray(30))).toMatchObject([
      { outcome: "accepted", offset: 0, length: 47, frame: { type: "DIAG" } },
    ]);
  });
});
