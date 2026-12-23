import { describe, expect, expectTypeOf, it } from "vitest";

import { type SampleFrame } from "../src/index.ts";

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
