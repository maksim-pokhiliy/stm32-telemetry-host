import {
  aDump,
  anUnfinishedTail,
  BOTH_NOT_READY,
  BOTH_VALID,
  type DumpExpectation,
  EVERY_100_MS,
} from "./expectation.ts";

const EVERY_TENTH_LONGER = { everyTenth: [120, 124], others: 100 } as const;

export const THE_RECOVERY_DUMPS: Readonly<Record<string, DumpExpectation>> = {
  "d013-sda-recovery.bin": aDump({}, { tail: anUnfinishedTail(0, 34172) }),
  "d013-bmp-reset.bin": aDump(
    { SAMPLE: 241, CALIB: 2 },
    {
      samples: [
        { sequence: [1101, 1108], firstMpuTimeMs: 110358, lastMpuTimeMs: 111058 },
        {
          ...BOTH_VALID,
          sequence: [196, 326],
          firstMpuTimeMs: 19858,
          lastMpuTimeMs: 32858,
        },
        {
          sequence: [0, 0],
          mpuStatus: "VALID",
          bmpStatus: "INVALID_DATA",
          firstMpuTimeMs: 262,
          firstBmpTimeMs: 263,
        },
        {
          sequence: [1, 10],
          bmpStatus: "NOT_READY",
          intervalBeforeMs: 96,
          intervalsMs: EVERY_100_MS,
        },
        {
          ...BOTH_VALID,
          sequence: [11, 101],
          firstMpuTimeMs: 1361,
          intervalBeforeMs: 103,
          lastMpuTimeMs: 10358,
          intervalsMs: { first: 97, others: 100 },
        },
      ],
      calibOffsets: [6496, 7032],
      named: [{ offset: 6526, fields: { type: "SAMPLE", seq: 0 } }],
      refused: [
        [368, 81, "oversized"],
        [6476, 19, "malformed-cobs"],
      ],
      validBmpMeasurements: 230,
    },
  ),
  "d013-boot-recovery.bin": aDump(
    { SAMPLE: 276, CALIB: 1 },
    {
      samples: [
        {
          ...BOTH_VALID,
          sequence: [102, 110],
          firstMpuTimeMs: 10458,
          lastMpuTimeMs: 11258,
          bmpLagMs: 2,
        },
        {
          ...BOTH_NOT_READY,
          sequence: [2455, 2515],
          firstMpuTimeMs: 245829,
          lastMpuTimeMs: 251953,
          intervalsMs: EVERY_TENTH_LONGER,
        },
        {
          ...BOTH_NOT_READY,
          sequence: [0, 98],
          firstMpuTimeMs: 149,
          intervalsMs: EVERY_TENTH_LONGER,
        },
        {
          sequence: [99, 108],
          mpuStatus: "NOT_READY",
          bmpStatus: "VALID",
          firstBmpTimeMs: 10293,
          intervalBeforeMs: 154,
          intervalsMs: { first: 98, others: 100 },
        },
        {
          ...BOTH_VALID,
          sequence: [109, 205],
          firstMpuTimeMs: 11322,
          intervalBeforeMs: 133,
          lastMpuTimeMs: 20922,
          intervalsMs: EVERY_100_MS,
          bmpLagMs: 2,
        },
      ],
      calibOffsets: [7846],
      named: [{ offset: 3292, fields: { type: "SAMPLE", seq: 0 } }],
      refused: [
        [414, 51, "oversized"],
        [3272, 19, "malformed-cobs"],
      ],
      validBmpMeasurements: 116,
    },
  ),
  "d013-normal.bin": aDump(
    { SAMPLE: 260 },
    {
      samples: [
        {
          ...BOTH_VALID,
          sequence: [2099, 2109],
          firstMpuTimeMs: 210322,
          lastMpuTimeMs: 211322,
          intervalsMs: EVERY_100_MS,
          bmpLagMs: 2,
        },
        {
          ...BOTH_VALID,
          sequence: [65, 313],
          firstMpuTimeMs: 6758,
          lastMpuTimeMs: 31558,
          intervalsMs: EVERY_100_MS,
          bmpLagMs: 2,
        },
      ],
      refused: [[506, 51, "oversized"]],
    },
  ),
  "d013-sda-normal.bin": aDump(
    { SAMPLE: 407, CALIB: 1 },
    {
      samples: [
        { sequence: [371, 381], firstMpuTimeMs: 37358, lastMpuTimeMs: 38358 },
        {
          ...BOTH_VALID,
          sequence: [502, 575],
          firstMpuTimeMs: 50458,
          bmpLagMs: 2,
        },
        {
          sequence: [576, 576],
          mpuStatus: "BUS_ERROR",
          bmpStatus: "BUS_ERROR",
          firstMpuTimeMs: 57872,
          firstBmpTimeMs: 57892,
        },
        { ...BOTH_NOT_READY, sequence: [577, 717] },
        {
          sequence: [718, 726],
          mpuStatus: "NOT_READY",
          bmpStatus: "VALID",
          firstBmpTimeMs: 72254,
        },
        {
          ...BOTH_VALID,
          sequence: [727, 897],
          firstMpuTimeMs: 73235,
          lastMpuTimeMs: 90235,
          intervalsMs: EVERY_100_MS,
          bmpLagMs: 2,
        },
      ],
      calibOffsets: [10494],
      named: [{ offset: 3962, fields: { type: "SAMPLE", seq: 576 } }],
      refused: [[506, 51, "oversized"]],
      validBmpMeasurements: 265,
    },
  ),
};
