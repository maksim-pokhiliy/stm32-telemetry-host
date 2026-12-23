import {
  aDump,
  anUnfinishedTail,
  BOTH_VALID,
  type DumpExpectation,
  EVERY_100_MS,
  type SampleRun,
} from "./expectation.ts";

const AFTER_A_RESET = { first: 97, others: 100 } as const;

const aSteadyRun = (
  sequence: SampleRun["sequence"],
  [firstMpuTimeMs, lastMpuTimeMs]: readonly [number, number],
): SampleRun => ({
  ...BOTH_VALID,
  sequence,
  firstMpuTimeMs,
  lastMpuTimeMs,
  intervalsMs: EVERY_100_MS,
  bmpLagMs: 1,
});

const aRunAfterAReset = (
  sequence: SampleRun["sequence"],
  times: readonly [number, number],
): SampleRun => ({ ...aSteadyRun(sequence, times), intervalsMs: AFTER_A_RESET });

export const THE_TEXT_AND_SAMPLE_DUMPS: Readonly<Record<string, DumpExpectation>> = {
  "m5-baseline-60s.bin": aDump({}, { tail: anUnfinishedTail(0, 99035) }),
  "m5-after-baseline-16s.bin": aDump({}, { tail: anUnfinishedTail(0, 25863) }),
  "uart-buffer-test.bin": aDump(
    {},
    {
      refused: [
        [0, 9862, "oversized"],
        [9863, 2, "malformed-cobs"],
      ],
      tail: anUnfinishedTail(9866, 20855),
    },
  ),
  "normal-stream.bin": aDump(
    { SAMPLE: 71, CALIB: 1 },
    {
      samples: [
        { ...aRunAfterAReset([0, 70], [214, 7211]), firstBmpTimeMs: 215, lastBmpTimeMs: 7212 },
      ],
      calibOffsets: [50650],
      named: [{ offset: 50680, fields: { type: "SAMPLE", seq: 0 } }],
      refused: [[0, 50649, "oversized"]],
    },
  ),
  "m6-sample-100s.bin": aDump(
    { SAMPLE: 1111, CALIB: 2 },
    {
      samples: [aRunAfterAReset([0, 149], [214, 15111]), aRunAfterAReset([0, 960], [214, 96211])],
      calibOffsets: [1, 6951],
      named: [
        {
          offset: 31,
          fields: {
            type: "SAMPLE",
            seq: 0,
            mpuTimeMs: 214,
            bmpTimeMs: 215,
            mpuStatus: "VALID",
            accelX: 164,
            accelY: 408,
            accelZ: 13368,
            mpuTempCenti: 2533,
            gyroX: -818,
            gyroY: 96,
            gyroZ: -51,
            bmpStatus: "VALID",
            rawPress: 333678,
            rawTemp: 531272,
            tempCenti: 2384,
            pressQ24_8: 26284197,
            crc: 0xe54a,
          },
        },
      ],
      refused: [[6931, 19, "malformed-cobs"]],
    },
  ),
  "reset-mid-frame.bin": aDump(
    { SAMPLE: 183, CALIB: 2 },
    {
      samples: [
        {
          ...BOTH_VALID,
          sequence: [434, 444],
          firstMpuTimeMs: 43611,
          lastMpuTimeMs: 44611,
        },
        { ...BOTH_VALID, sequence: [467, 506] },
        {
          ...BOTH_VALID,
          sequence: [0, 131],
          firstMpuTimeMs: 214,
          lastMpuTimeMs: 13311,
          intervalsMs: AFTER_A_RESET,
        },
      ],
      calibOffsets: [2418, 2476],
      named: [],
      refused: [
        [506, 51, "oversized"],
        [2398, 19, "malformed-cobs"],
        [2448, 27, "malformed-cobs"],
      ],
    },
  ),
  "calib-delim-fail.bin": aDump(
    { SAMPLE: 257, CALIB: 2 },
    {
      samples: [
        {
          ...BOTH_VALID,
          sequence: [177, 187],
          firstMpuTimeMs: 17911,
          lastMpuTimeMs: 18911,
          bmpLagMs: 1,
        },
        { ...BOTH_VALID, sequence: [245, 299], bmpLagMs: 1 },
        aRunAfterAReset([0, 107], [214, 10911]),
        aRunAfterAReset([1, 83], [314, 8511]),
      ],
      calibOffsets: [3108, 8126],
      named: [
        { offset: 3138, fields: { type: "SAMPLE", seq: 0 } },
        { offset: 8156, fields: { type: "SAMPLE", seq: 1 } },
      ],
      refused: [
        [506, 51, "oversized"],
        [3088, 19, "malformed-cobs"],
        [8106, 19, "malformed-cobs"],
      ],
    },
  ),
  "m6-sample-control-100s-first.bin": aDump(
    { SAMPLE: 1010 },
    {
      samples: [aSteadyRun([54, 64], [5611, 6611]), aSteadyRun([203, 1201], [20511, 120311])],
      refused: [[506, 52, "oversized"]],
    },
  ),
  "m6-sample-control-100s.bin": aDump(
    { SAMPLE: 1011 },
    {
      samples: [aSteadyRun([124, 134], [12611, 13611]), aSteadyRun([195, 1194], [19711, 119611])],
      refused: [[506, 51, "oversized"]],
    },
  ),
  "mpu-dlpf6-rest-100s.bin": aDump(
    { SAMPLE: 1202 },
    { samples: [aSteadyRun([120, 1321], [12211, 132311])] },
  ),
  "mpu-dlpf6-tap.bin": aDump(
    { SAMPLE: 154 },
    {
      samples: [
        aSteadyRun([1322, 1326], [132411, 132811]),
        aSteadyRun([2007, 2155], [200911, 215711]),
      ],
      refused: [[230, 75, "oversized"]],
    },
  ),
  "stream-reconnect/dump1.bin": aDump(
    { SAMPLE: 30 },
    { samples: [aSteadyRun([1802, 1831], [180411, 183311])] },
  ),
  "stream-reconnect/dump2.bin": aDump(
    { SAMPLE: 30 },
    {
      samples: [aSteadyRun([1835, 1864], [183711, 186611])],
      tail: anUnfinishedTail(1380, 26),
    },
  ),
  "stream-reconnect/dump3.bin": aDump(
    { SAMPLE: 40 },
    { samples: [aSteadyRun([1876, 1915], [187811, 191711])] },
  ),
  "stream-reconnect/dump4.bin": aDump(
    { SAMPLE: 20 },
    { samples: [aSteadyRun([1917, 1936], [191911, 193811])] },
  ),
  "stream-reconnect/dump5.bin": aDump(
    { SAMPLE: 29 },
    {
      samples: [aSteadyRun([1958, 1986], [196011, 198811])],
      named: [{ offset: 47, fields: { type: "SAMPLE", seq: 1958 } }],
      refused: [[0, 46, "crc-mismatch"]],
    },
  ),
};
