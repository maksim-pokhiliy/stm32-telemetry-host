import { describe, expect, expectTypeOf, it } from "vitest";

import {
  type CalibFrame,
  type Candidate,
  type createFrameReceiver,
  type DiagFrame,
  type Frame,
  type FrameReceiver,
  type FrameVerdict,
  type readFrame,
  type SampleFrame,
  type SensorStatus,
  type UnfinishedTail,
} from "../src/index.ts";

type AlwaysReadable =
  | "type"
  | "version"
  | "crc"
  | "bytes"
  | "seq"
  | "mpuStatus"
  | "mpuTimeMs"
  | "bmpStatus"
  | "bmpTimeMs";

type MpuMeasurement = "accelX" | "accelY" | "accelZ" | "mpuTempCenti" | "gyroX" | "gyroY" | "gyroZ";

type BmpMeasurement = "rawPress" | "rawTemp" | "tempCenti" | "pressQ24_8";

const THE_COMMON_FIELDS = {
  type: "SAMPLE",
  version: 1,
  crc: 0,
  bytes: new Uint8Array(44),
  seq: 7,
  mpuTimeMs: 100,
  bmpTimeMs: 101,
} as const;

const aSampleWithNoMeasurement = (): SampleFrame => ({
  ...THE_COMMON_FIELDS,
  mpuStatus: "NOT_READY",
  bmpStatus: "TIMEOUT",
});

const aSampleOfTheMpuAlone = (): SampleFrame => ({
  ...THE_COMMON_FIELDS,
  mpuStatus: "VALID",
  accelX: 1,
  accelY: 2,
  accelZ: 3,
  mpuTempCenti: 4,
  gyroX: 5,
  gyroY: 6,
  gyroZ: 7,
  bmpStatus: "BUS_ERROR",
});

const aSampleOfTheBmpAlone = (): SampleFrame => ({
  ...THE_COMMON_FIELDS,
  mpuStatus: "BUS_ERROR",
  bmpStatus: "VALID",
  rawPress: 8,
  rawTemp: 9,
  tempCenti: 10,
  pressQ24_8: 11,
});

describe("the type of a SAMPLE", () => {
  it("holds no measurement for a reader who has checked no status", () => {
    const sample = aSampleWithNoMeasurement();

    expectTypeOf<keyof typeof sample>().toEqualTypeOf<AlwaysReadable>();

    // @ts-expect-error an MPU measurement needs a check of mpuStatus
    expect(sample.accelX).toBeUndefined();
    // @ts-expect-error a BMP measurement needs a check of bmpStatus
    expect(sample.rawPress).toBeUndefined();
    // @ts-expect-error destructuring needs the same check
    const { gyroZ } = sample;

    expect(gyroZ).toBeUndefined();
  });

  it("gives the measurements of the MPU, and no others, after a check of its status", () => {
    const sample = aSampleOfTheMpuAlone();

    if (sample.mpuStatus !== "VALID") {
      throw new Error("The sample of this test has a valid MPU.");
    }

    expectTypeOf<keyof typeof sample>().toEqualTypeOf<AlwaysReadable | MpuMeasurement>();
    expectTypeOf<(typeof sample)[MpuMeasurement]>().toEqualTypeOf<number>();
    expect(sample.accelX).toBe(1);

    // @ts-expect-error a check of the MPU says nothing of the BMP
    expect(sample.rawPress).toBeUndefined();
  });

  it("gives the measurements of the BMP, and no others, after a check of its status", () => {
    const sample = aSampleOfTheBmpAlone();

    if (sample.bmpStatus !== "VALID") {
      throw new Error("The sample of this test has a valid BMP.");
    }

    expectTypeOf<keyof typeof sample>().toEqualTypeOf<AlwaysReadable | BmpMeasurement>();
    expectTypeOf<(typeof sample)[BmpMeasurement]>().toEqualTypeOf<number>();
    expect(sample.rawPress).toBe(8);

    // @ts-expect-error a check of the BMP says nothing of the MPU
    expect(sample.accelX).toBeUndefined();
  });

  it("holds no measurement after a check that found the sensor not VALID", () => {
    const sample = aSampleWithNoMeasurement();

    if (sample.mpuStatus === "VALID" || sample.bmpStatus === "VALID") {
      throw new Error("The sample of this test has no valid sensor.");
    }

    expectTypeOf<keyof typeof sample>().toEqualTypeOf<AlwaysReadable>();

    // @ts-expect-error a status other than VALID comes with no measurement
    expect(sample.accelX).toBeUndefined();
  });
});

type ReasonOf<Result, Outcome> =
  Extract<Result, { outcome: Outcome }> extends {
    reason: infer Reason;
  }
    ? Reason
    : never;

const THE_FLAGS = [0, 1] as const satisfies readonly DiagFrame["mpuReady"][];

const THE_SKIPPED = ["unsupported-version", "unknown-type"] as const;

const THE_REJECTED = [
  "oversized",
  "too-short",
  "crc-mismatch",
  "wrong-length",
  "field-constraint",
] as const;

const THE_STATUSES = [
  "VALID",
  "NOT_READY",
  "INVALID_DATA",
  "NACK_ADDR",
  "NACK_DATA",
  "TIMEOUT",
  "BUS_ERROR",
  "OTHER_ERROR",
] as const;

describe("the type of a frame", () => {
  it("is one of three, told apart by its type", () => {
    const sample: Frame = aSampleWithNoMeasurement();

    expectTypeOf<Frame>().toEqualTypeOf<SampleFrame | DiagFrame | CalibFrame>();
    expectTypeOf<SampleFrame["type"]>().toEqualTypeOf<"SAMPLE">();
    expectTypeOf<DiagFrame["type"]>().toEqualTypeOf<"DIAG">();
    expectTypeOf<CalibFrame["type"]>().toEqualTypeOf<"CALIB">();
    expect(sample.type).toBe("SAMPLE");
  });

  it("holds each readiness flag of a DIAG as 0 or 1", () => {
    expectTypeOf<DiagFrame["mpuReady"]>().toEqualTypeOf<(typeof THE_FLAGS)[number]>();
    expectTypeOf<DiagFrame["bmpReady"]>().toEqualTypeOf<(typeof THE_FLAGS)[number]>();
    expect(THE_FLAGS).toStrictEqual([0, 1]);
  });

  it("holds the status of a sensor as one of the eight names", () => {
    expectTypeOf<SensorStatus>().toEqualTypeOf<(typeof THE_STATUSES)[number]>();
    expectTypeOf<SampleFrame["mpuStatus"]>().toEqualTypeOf<SensorStatus>();
    expectTypeOf<SampleFrame["bmpStatus"]>().toEqualTypeOf<SensorStatus>();
    expect(THE_STATUSES).toHaveLength(8);
  });

  it("holds its bytes as a plain Uint8Array on an ArrayBuffer of its own", () => {
    const { bytes } = aSampleWithNoMeasurement();

    expectTypeOf<SampleFrame["bytes"]>().toEqualTypeOf<Uint8Array<ArrayBuffer>>();
    expectTypeOf<DiagFrame["bytes"]>().toEqualTypeOf<Uint8Array<ArrayBuffer>>();
    expectTypeOf<CalibFrame["bytes"]>().toEqualTypeOf<Uint8Array<ArrayBuffer>>();
    expect(bytes.buffer).toBeInstanceOf(ArrayBuffer);
  });

  it("lets no field be written", () => {
    const sample = aSampleWithNoMeasurement();

    Object.freeze(sample);

    expectTypeOf<SampleFrame>().branded.toEqualTypeOf<Readonly<SampleFrame>>();
    expectTypeOf<DiagFrame>().branded.toEqualTypeOf<Readonly<DiagFrame>>();
    expectTypeOf<CalibFrame>().branded.toEqualTypeOf<Readonly<CalibFrame>>();
    expect(() => {
      // @ts-expect-error a field of a frame is read-only
      sample.seq = 8;
    }).toThrow(TypeError);
  });
});

describe("the type of a result", () => {
  it("names the reasons of the entry for decoded frames, and malformed COBS is none of them", () => {
    expectTypeOf<ReturnType<typeof readFrame>>().toEqualTypeOf<FrameVerdict>();
    expectTypeOf<FrameVerdict["outcome"]>().toEqualTypeOf<"accepted" | "skipped" | "rejected">();
    expectTypeOf<keyof FrameVerdict>().toEqualTypeOf<"outcome">();
    expectTypeOf<ReasonOf<FrameVerdict, "skipped">>().toEqualTypeOf<(typeof THE_SKIPPED)[number]>();
    expectTypeOf<ReasonOf<FrameVerdict, "rejected">>().toEqualTypeOf<
      (typeof THE_REJECTED)[number]
    >();
    expect([...THE_SKIPPED, ...THE_REJECTED]).not.toContain("malformed-cobs");
  });

  it("adds malformed COBS, as rejected, and a place to the candidate of a stream", () => {
    expectTypeOf<Candidate["outcome"]>().toEqualTypeOf<FrameVerdict["outcome"]>();
    expectTypeOf<keyof Candidate>().toEqualTypeOf<"outcome" | "offset" | "length">();
    expectTypeOf<ReasonOf<Candidate, "skipped">>().toEqualTypeOf<(typeof THE_SKIPPED)[number]>();
    expectTypeOf<ReasonOf<Candidate, "rejected">>().toEqualTypeOf<
      (typeof THE_REJECTED)[number] | "malformed-cobs"
    >();
    expect(THE_REJECTED).toHaveLength(5);
  });

  it("is a list of candidates from a push, and at most one tail from an end", () => {
    const tail: UnfinishedTail = { outcome: "unfinished", offset: 0, length: 1 };

    expectTypeOf<ReturnType<typeof createFrameReceiver>>().toEqualTypeOf<FrameReceiver>();
    expectTypeOf<ReturnType<FrameReceiver["push"]>>().toEqualTypeOf<readonly Candidate[]>();
    expectTypeOf<ReturnType<FrameReceiver["end"]>>().toEqualTypeOf<UnfinishedTail | undefined>();
    expectTypeOf<keyof UnfinishedTail>().toEqualTypeOf<"outcome" | "offset" | "length">();
    expect(tail.outcome).toBe("unfinished");
  });
});
