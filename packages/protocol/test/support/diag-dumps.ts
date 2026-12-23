import {
  aDump,
  AN_UNDISTURBED_SECOND,
  BOTH_NOT_READY,
  BOTH_READY,
  BOTH_VALID,
  type DumpExpectation,
  EVERY_100_MS,
  NO_FAILED_READ,
  TEN_READS_OF_EACH,
  undisturbed,
} from "./expectation.ts";

const A_SECOND_WITHOUT_A_READ = {
  ...NO_FAILED_READ,
  mpuReady: 0,
  bmpReady: 0,
  mpuOk: 0,
  bmpOk: 0,
  busClear: 0,
} as const;

export const THE_DIAG_DUMPS: Readonly<Record<string, DumpExpectation>> = {
  "diag-normal.bin": aDump(
    { SAMPLE: 309, DIAG: 31 },
    {
      samples: [
        {
          ...BOTH_VALID,
          sequence: [55, 64],
          firstMpuTimeMs: 5758,
          lastMpuTimeMs: 6658,
          bmpLagMs: 2,
        },
        {
          ...BOTH_VALID,
          sequence: [158, 456],
          firstMpuTimeMs: 16058,
          lastMpuTimeMs: 45858,
          intervalsMs: EVERY_100_MS,
          bmpLagMs: 2,
        },
      ],
      diags: [undisturbed([6, 6]), undisturbed([16, 45])],
      named: [{ offset: 230, fields: { type: "DIAG", uptimeS: 6, lastSampleSeq: 59 } }],
      refused: [[508, 49, "oversized"]],
    },
  ),
  "diag-sda.bin": aDump(
    { SAMPLE: 850, DIAG: 84, CALIB: 2 },
    {
      samples: [
        {
          ...BOTH_VALID,
          sequence: [26472, 26958],
          firstMpuTimeMs: 2647458,
          lastMpuTimeMs: 2696058,
        },
        {
          ...BOTH_VALID,
          sequence: [0, 44],
          firstMpuTimeMs: 261,
          intervalsMs: { first: 97, others: 100 },
        },
        {
          sequence: [45, 45],
          mpuStatus: "BUS_ERROR",
          bmpStatus: "TIMEOUT",
          firstMpuTimeMs: 4792,
          intervalBeforeMs: 134,
          firstBmpTimeMs: 4828,
        },
        {
          ...BOTH_NOT_READY,
          sequence: [46, 185],
          intervalBeforeMs: 64,
          intervalsMs: { firstTenth: 108, everyTenth: [136], others: 100 },
        },
        {
          ...BOTH_VALID,
          sequence: [186, 362],
          firstMpuTimeMs: 19420,
          intervalBeforeMs: 224,
          lastMpuTimeMs: 37017,
          firstBmpTimeMs: 19421,
          intervalsMs: { first: 97, others: 100 },
        },
      ],
      diags: [
        { uptimesS: [2648, 2695], fields: { ...BOTH_READY, ...TEN_READS_OF_EACH } },
        { uptimesS: [1, 4], fields: { busClear: 0 } },
        {
          uptimesS: [5, 5],
          fields: {
            mpuReady: 0,
            mpuOk: 5,
            mpuBus: 1,
            bmpReady: 0,
            bmpOk: 5,
            bmpTimeout: 1,
            recover: 2,
            busClear: 0,
            lastSampleSeq: 49,
          },
        },
        { uptimesS: [6, 6], fields: { ...A_SECOND_WITHOUT_A_READ, recover: 5 } },
        { uptimesS: [7, 17], fields: A_SECOND_WITHOUT_A_READ },
        { uptimesS: [18, 18], fields: { ...A_SECOND_WITHOUT_A_READ, recover: 41 } },
        {
          uptimesS: [19, 19],
          fields: { ...BOTH_READY, mpuOk: 1, bmpOk: 1, recover: 42, busClear: 0 },
        },
        {
          uptimesS: [20, 36],
          fields: { ...TEN_READS_OF_EACH, ...NO_FAILED_READ, busClear: 0 },
        },
      ],
      calibOffsets: [24726, 34176],
      named: [
        { offset: 24756, fields: { type: "SAMPLE", seq: 0, mpuTimeMs: 261 } },
        { offset: 27018, fields: { type: "SAMPLE", seq: 45 } },
        { offset: 27248, fields: { type: "DIAG", uptimeS: 5, crc: 0x5c09 } },
      ],
      refused: [[24706, 19, "malformed-cobs"]],
      validBmpMeasurements: 709,
    },
  ),
  "diag-uart-fail.bin": aDump(
    { SAMPLE: 405, DIAG: 38, CALIB: 1 },
    {
      samples: [
        {
          ...BOTH_VALID,
          sequence: [81, 358],
          firstMpuTimeMs: 8358,
          lastMpuTimeMs: 36058,
          bmpLagMs: 2,
        },
        {
          ...BOTH_VALID,
          sequence: [0, 126],
          firstMpuTimeMs: 261,
          lastMpuTimeMs: 12858,
          intervalsMs: { first: 97, others: 100 },
          bmpLagMs: 2,
        },
      ],
      diags: [
        { uptimesS: [9, 35], fields: { ...BOTH_READY, ...TEN_READS_OF_EACH } },
        { uptimesS: [2, 2], fields: { ...AN_UNDISTURBED_SECOND, lastSampleSeq: 19 } },
        { uptimesS: [3, 12], fields: TEN_READS_OF_EACH },
      ],
      calibOffsets: [14123],
      named: [
        { offset: 14153, fields: { type: "SAMPLE", seq: 0 } },
        { offset: 14614, fields: { type: "SAMPLE", seq: 10 } },
        { offset: 15074, fields: { type: "DIAG", uptimeS: 2, crc: 0x2cfd } },
      ],
      refused: [[14084, 38, "malformed-cobs"]],
    },
  ),
};
