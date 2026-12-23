import { describe, expect, it } from "vitest";

import { readFrame } from "../src/index.ts";

import {
  aCalib,
  aDiag,
  aSample,
  THE_REFERENCE_CALIB,
  THE_REFERENCE_DIAG,
  THE_REFERENCE_SAMPLE,
  withByte,
} from "./support/frames.ts";
import { theWrongAnswersOver256Values } from "./support/sweep.ts";

const THE_STATUSES = [
  "VALID",
  "NOT_READY",
  "INVALID_DATA",
  "NACK_ADDR",
  "NACK_DATA",
  "TIMEOUT",
  "BUS_ERROR",
  "OTHER_ERROR",
];

const NO_MPU_MEASUREMENT = {
  accelX: 0,
  accelY: 0,
  accelZ: 0,
  mpuTempCenti: 0,
  gyroX: 0,
  gyroY: 0,
  gyroZ: 0,
} as const;

const NO_BMP_MEASUREMENT = { rawPress: 0, rawTemp: 0, tempCenti: 0, pressQ24_8: 0 } as const;

const THE_SENSORS = [
  {
    sensor: "MPU",
    status: "mpuStatus",
    zeroed: NO_MPU_MEASUREMENT,
    firstMeasurementByte: 15,
    lastMeasurementByte: 28,
  },
  {
    sensor: "BMP",
    status: "bmpStatus",
    zeroed: NO_BMP_MEASUREMENT,
    firstMeasurementByte: 30,
    lastMeasurementByte: 41,
  },
] as const;

const THE_VALUES_BEYOND_20_BITS = [0x100000, 0x200000, 0x400000, 0x800000, 0xffffff];

const THE_CODES_WITHOUT_A_MEASUREMENT = [1, 2, 3, 4, 5, 6, 7];

const A_VIOLATED_CONSTRAINT = { outcome: "rejected", reason: "field-constraint" };

const theCrcFieldOf = (decoded: Uint8Array): number => {
  const [low = 0, high = 0] = decoded.slice(-2);

  return low + 256 * high;
};

const accepted = (decoded: Uint8Array, fields: object) => ({
  outcome: "accepted",
  frame: { ...fields, crc: theCrcFieldOf(decoded), bytes: decoded },
});

const without = (fields: object, names: object) =>
  Object.fromEntries(Object.entries(fields).filter(([name]) => !(name in names)));

describe.each(THE_SENSORS)(
  "the $sensor part of a SAMPLE",
  ({ status, zeroed, firstMeasurementByte, lastMeasurementByte }) => {
    it.each(THE_CODES_WITHOUT_A_MEASUREMENT)(
      "has the status and the time and no measurement under the code %i, and the other sensor keeps its values",
      (code) => {
        const decoded = aSample({ ...zeroed, [status]: code });

        expect(readFrame(decoded)).toStrictEqual(
          accepted(decoded, {
            ...without(THE_REFERENCE_SAMPLE.fields, zeroed),
            [status]: THE_STATUSES[code],
          }),
        );
      },
    );

    it("refuses the whole SAMPLE under every code but the eight known ones", () => {
      expect(
        theWrongAnswersOver256Values(
          (code) => aSample({ ...zeroed, [status]: code }),
          (code) => (code < THE_STATUSES.length ? "accepted" : "field-constraint"),
        ),
      ).toStrictEqual([]);
    });

    it("refuses the SAMPLE for any one nonzero measurement byte under a status other than VALID", () => {
      const frames = THE_CODES_WITHOUT_A_MEASUREMENT.flatMap((code) =>
        Array.from({ length: lastMeasurementByte - firstMeasurementByte + 1 }, (_, index) => {
          const at = firstMeasurementByte + index;

          return { code, at, decoded: withByte(aSample({ ...zeroed, [status]: code }), at, 1) };
        }),
      );
      const theOnesLetThrough = frames
        .filter(({ decoded }) => {
          const verdict = readFrame(decoded);

          return verdict.outcome === "accepted" || verdict.reason !== "field-constraint";
        })
        .map(({ code, at }) => `byte ${at} under the code ${code}`);

      expect(theOnesLetThrough).toStrictEqual([]);
    });

    it("keeps zeros as values under VALID", () => {
      const decoded = aSample(zeroed);

      expect(readFrame(decoded)).toStrictEqual(
        accepted(decoded, { ...THE_REFERENCE_SAMPLE.fields, ...zeroed }),
      );
    });
  },
);

describe("a raw field of the BMP280", () => {
  it.each(["rawPress", "rawTemp"])("holds 20 bits and no more: %s", (field) => {
    const decoded = aSample({ [field]: 0xfffff });

    expect(readFrame(decoded)).toStrictEqual(
      accepted(decoded, { ...THE_REFERENCE_SAMPLE.fields, [field]: 0xfffff }),
    );
    expect(
      THE_VALUES_BEYOND_20_BITS.map((value) => readFrame(aSample({ [field]: value }))),
    ).toStrictEqual(THE_VALUES_BEYOND_20_BITS.map(() => A_VIOLATED_CONSTRAINT));
  });
});

describe("a readiness flag of a DIAG", () => {
  it.each(["mpuReady", "bmpReady"])("is 0 or 1 and nothing else: %s", (flag) => {
    const decoded = aDiag({ [flag]: 0 });

    expect(readFrame(decoded)).toStrictEqual(
      accepted(decoded, { ...THE_REFERENCE_DIAG.fields, [flag]: 0 }),
    );
    expect(
      theWrongAnswersOver256Values(
        (value) => aDiag({ [flag]: value }),
        (value) => (value < 2 ? "accepted" : "field-constraint"),
      ),
    ).toStrictEqual([]);
  });
});

const A_DIAG_OF_DISTINCT_BYTES = {
  uptimeS: 0x00132132,
  recover: 0x49484746,
  busClear: 0x4d4c4b4a,
  mpuReady: 1,
  mpuOk: 0x504f,
  mpuNack: 0x5251,
  mpuTimeout: 0x5453,
  mpuBus: 0x5655,
  mpuOther: 0x5857,
  mpuCompError: 0x5a59,
  bmpReady: 0,
  bmpOk: 0x5d5c,
  bmpNack: 0x5f5e,
  bmpTimeout: 0x6160,
  bmpBus: 0x6362,
  bmpOther: 0x6564,
  bmpCompError: 0x6766,
  lastSampleSeq: 0x6b6a6968,
};

describe("the fields of a DIAG", () => {
  it("are each read from their own bytes, the low byte first, when no two bytes are the same", () => {
    const decoded = aDiag(A_DIAG_OF_DISTINCT_BYTES);

    expect(readFrame(decoded)).toStrictEqual(
      accepted(decoded, { ...THE_REFERENCE_DIAG.fields, ...A_DIAG_OF_DISTINCT_BYTES }),
    );
  });
});

describe("the uptime of a DIAG", () => {
  it("reaches 4,294,967 seconds and no further", () => {
    const decoded = aDiag({ uptimeS: 4_294_967 });

    expect(readFrame(decoded)).toStrictEqual(
      accepted(decoded, { ...THE_REFERENCE_DIAG.fields, uptimeS: 4_294_967 }),
    );
    expect(readFrame(aDiag({ uptimeS: 4_294_968 }))).toStrictEqual(A_VIOLATED_CONSTRAINT);
    expect(readFrame(aDiag({ uptimeS: 0xffffffff }))).toStrictEqual(A_VIOLATED_CONSTRAINT);
  });
});

const THE_LOWEST_INT16 = -32768;

const THE_HIGHEST_INT16 = 32767;

const THE_HIGHEST_UINT16 = 65535;

const THE_HIGHEST_UINT32 = 0xffffffff;

const anMpuFullOf = (value: number) => ({
  accelX: value,
  accelY: value,
  accelZ: value,
  mpuTempCenti: value,
  gyroX: value,
  gyroY: value,
  gyroZ: value,
});

const aCalibrationFullOf = (signed: number, unsigned: number) => ({
  digT1: unsigned,
  digT2: signed,
  digT3: signed,
  digP1: unsigned,
  digP2: signed,
  digP3: signed,
  digP4: signed,
  digP5: signed,
  digP6: signed,
  digP7: signed,
  digP8: signed,
  digP9: signed,
});

const THE_CONTRADICTORY_COUNTERS = {
  uptimeS: 0,
  recover: THE_HIGHEST_UINT32,
  busClear: THE_HIGHEST_UINT32,
  mpuReady: 0,
  mpuOk: THE_HIGHEST_UINT16,
  mpuNack: THE_HIGHEST_UINT16,
  mpuTimeout: THE_HIGHEST_UINT16,
  mpuBus: THE_HIGHEST_UINT16,
  mpuOther: THE_HIGHEST_UINT16,
  mpuCompError: THE_HIGHEST_UINT16,
  bmpReady: 0,
  bmpOk: THE_HIGHEST_UINT16,
  bmpNack: THE_HIGHEST_UINT16,
  bmpTimeout: THE_HIGHEST_UINT16,
  bmpBus: THE_HIGHEST_UINT16,
  bmpOther: THE_HIGHEST_UINT16,
  bmpCompError: THE_HIGHEST_UINT16,
  lastSampleSeq: THE_HIGHEST_UINT32,
};

describe("a frame that no sensor could have measured", () => {
  it.each([
    [
      "the lowest measurements, the reset value of the BMP280 and the highest counters",
      {
        seq: THE_HIGHEST_UINT32,
        mpuTimeMs: THE_HIGHEST_UINT32,
        bmpTimeMs: THE_HIGHEST_UINT32,
        ...anMpuFullOf(THE_LOWEST_INT16),
        rawPress: 0x80000,
        rawTemp: 0x80000,
        tempCenti: THE_LOWEST_INT16,
        pressQ24_8: THE_HIGHEST_UINT32,
      },
    ],
    [
      "the highest measurements, no pressure and a BMP time long before the MPU time",
      {
        bmpTimeMs: 0,
        ...anMpuFullOf(THE_HIGHEST_INT16),
        tempCenti: THE_HIGHEST_INT16,
        pressQ24_8: 0,
      },
    ],
  ])("is accepted as a SAMPLE with %s", (_content, values) => {
    const decoded = aSample(values);

    expect(readFrame(decoded)).toStrictEqual(
      accepted(decoded, { ...THE_REFERENCE_SAMPLE.fields, ...values }),
    );
  });

  it("is accepted as a DIAG whose counters contradict its uptime and its readiness", () => {
    const decoded = aDiag(THE_CONTRADICTORY_COUNTERS);

    expect(readFrame(decoded)).toStrictEqual(
      accepted(decoded, { ...THE_REFERENCE_DIAG.fields, ...THE_CONTRADICTORY_COUNTERS }),
    );
  });

  it.each([
    { content: "nothing but zeros", values: aCalibrationFullOf(0, 0) },
    {
      content: "the ends of the ranges",
      values: aCalibrationFullOf(THE_LOWEST_INT16, THE_HIGHEST_UINT16),
    },
  ])("is accepted as a CALIB of $content", ({ values }) => {
    const decoded = aCalib(values);

    expect(readFrame(decoded)).toStrictEqual(
      accepted(decoded, { ...THE_REFERENCE_CALIB.fields, ...values }),
    );
  });
});
