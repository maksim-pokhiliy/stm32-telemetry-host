import {
  aDump,
  anUnfinishedTail,
  BOTH_VALID,
  type DumpExpectation,
  EVERY_100_MS,
  type Range,
  undisturbed,
} from "./expectation.ts";

interface SensorCapture {
  readonly older: Range;
  readonly olderTimesMs?: Range;
  readonly olderDiags?: 1;
  readonly main: Range;
  readonly mainTimesMs: Range;
  readonly uptimesS: Range;
}

const aSensorCapture = (
  accepted: { readonly SAMPLE: number; readonly DIAG: number },
  { older, olderTimesMs, olderDiags, main, mainTimesMs, uptimesS }: SensorCapture,
  rest: Pick<Partial<DumpExpectation>, "refused" | "tail">,
): DumpExpectation =>
  aDump(accepted, {
    samples: [
      {
        ...BOTH_VALID,
        sequence: older,
        ...(olderTimesMs && { firstMpuTimeMs: olderTimesMs[0], lastMpuTimeMs: olderTimesMs[1] }),
      },
      {
        ...BOTH_VALID,
        sequence: main,
        firstMpuTimeMs: mainTimesMs[0],
        lastMpuTimeMs: mainTimesMs[1],
        intervalsMs: EVERY_100_MS,
        bmpLagMs: 2,
      },
    ],
    diags: [...(olderDiags ? [undisturbed("unstated")] : []), undisturbed(uptimesS)],
    ...rest,
  });

export const THE_SENSOR_DUMPS: Readonly<Record<string, DumpExpectation>> = {
  "step17/accel-pos1.bin": aSensorCapture(
    { SAMPLE: 109, DIAG: 11 },
    {
      older: [650, 659],
      olderTimesMs: [65262, 66163],
      olderDiags: 1,
      main: [325, 423],
      mainTimesMs: [32758, 42558],
      uptimesS: [33, 42],
    },
    { refused: [[508, 49, "oversized"]] },
  ),
  "step17/accel-pos2.bin": aSensorCapture(
    { SAMPLE: 105, DIAG: 10 },
    { older: [424, 429], main: [692, 790], mainTimesMs: [69458, 79258], uptimesS: [70, 79] },
    { refused: [[276, 65, "oversized"]] },
  ),
  "step17/accel-pos3.bin": aSensorCapture(
    { SAMPLE: 105, DIAG: 10 },
    { older: [791, 796], main: [1442, 1540], mainTimesMs: [144458, 154258], uptimesS: [145, 154] },
    { refused: [[276, 65, "oversized"]] },
  ),
  "step17/accel-pos4.bin": aSensorCapture(
    { SAMPLE: 104, DIAG: 10 },
    {
      older: [1542, 1546],
      main: [1877, 1975],
      mainTimesMs: [187958, 197758],
      uptimesS: [188, 197],
    },
    {
      refused: [
        [0, 18, "unsupported-version"],
        [249, 65, "oversized"],
      ],
    },
  ),
  "step17/accel-pos5.bin": aSensorCapture(
    { SAMPLE: 104, DIAG: 11 },
    {
      older: [1976, 1980],
      olderDiags: 1,
      main: [2328, 2426],
      mainTimesMs: [233058, 242858],
      uptimesS: [233, 242],
    },
    { refused: [[278, 63, "oversized"]] },
  ),
  "step17/accel-pos6.bin": aSensorCapture(
    { SAMPLE: 104, DIAG: 11 },
    {
      older: [2427, 2431],
      olderDiags: 1,
      main: [2726, 2824],
      mainTimesMs: [272858, 282658],
      uptimesS: [273, 282],
    },
    { refused: [[278, 63, "oversized"]] },
  ),
  "step17/gyro-rot1.bin": aSensorCapture(
    { SAMPLE: 58, DIAG: 6 },
    {
      older: [2826, 2834],
      olderDiags: 1,
      main: [3536, 3584],
      mainTimesMs: [353858, 358658],
      uptimesS: [354, 358],
    },
    { refused: [[462, 58, "oversized"]], tail: anUnfinishedTail(3015, 32) },
  ),
  "step17/gyro-rot2.bin": aSensorCapture(
    { SAMPLE: 53, DIAG: 6 },
    {
      older: [3586, 3589],
      olderDiags: 1,
      main: [4002, 4050],
      mainTimesMs: [400458, 405258],
      uptimesS: [401, 405],
    },
    { refused: [[232, 74, "oversized"]] },
  ),
  "step17/gyro-rot3.bin": aSensorCapture(
    { SAMPLE: 56, DIAG: 5 },
    {
      older: [4051, 4056],
      main: [4216, 4265],
      mainTimesMs: [421858, 426758],
      uptimesS: [422, 426],
    },
    {},
  ),
  "step17/gyro-rot4-x.bin": aSensorCapture(
    { SAMPLE: 53, DIAG: 6 },
    {
      older: [4266, 4269],
      olderDiags: 1,
      main: [23895, 23943],
      mainTimesMs: [2389758, 2394558],
      uptimesS: [2390, 2394],
    },
    { refused: [[232, 89, "oversized"]] },
  ),
};
