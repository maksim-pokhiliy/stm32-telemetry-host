import { inspect, isDeepStrictEqual } from "node:util";

import { type Candidate, type Frame, type SampleFrame } from "../../src/index.ts";

import { hexOf } from "./bytes.ts";
import {
  type DiagRun,
  type DumpExpectation,
  type Intervals,
  type SampleRun,
} from "./expectation.ts";
import { THE_REFERENCE_CALIB } from "./frames.ts";

type Accepted = Extract<Candidate, { outcome: "accepted" }>;

type Fields = Readonly<Record<string, unknown>>;

type Sample = Accepted & { readonly frame: SampleFrame };

const THE_DIFFERENCES_SHOWN = 10;

const THE_BYTES_SHOWN = 100;

const THE_FEWEST_FRAMES_WITH_INTERVALS = 3;

export const acceptedOf = (candidates: readonly Candidate[]): readonly Accepted[] =>
  candidates.filter((candidate): candidate is Accepted => candidate.outcome === "accepted");

const ofType = (candidates: readonly Candidate[], type: Frame["type"]): readonly Accepted[] =>
  acceptedOf(candidates).filter(({ frame }) => frame.type === type);

export const theCountsOf = (candidates: readonly Candidate[]): DumpExpectation["accepted"] => ({
  SAMPLE: ofType(candidates, "SAMPLE").length,
  DIAG: ofType(candidates, "DIAG").length,
  CALIB: ofType(candidates, "CALIB").length,
});

const theFirstOf = (differences: readonly string[]): readonly string[] =>
  differences.length <= THE_DIFFERENCES_SHOWN
    ? differences
    : [
        ...differences.slice(0, THE_DIFFERENCES_SHOWN),
        `and ${differences.length - THE_DIFFERENCES_SHOWN} more`,
      ];

const thePlaceOf = (
  dump: Uint8Array,
  { offset, length }: { readonly offset: number; readonly length: number },
): string =>
  `at byte ${offset} a candidate of ${length} bytes, ${hexOf(
    dump.subarray(offset, offset + Math.min(length, THE_BYTES_SHOWN)),
  )}`;

const theFieldsOf = (frame: Frame): Fields => ({ ...frame });

const inARun = (first: number, last: number): readonly number[] => {
  if (last < first) {
    throw new Error(`The expectation states a run from ${first} to ${last}, which holds nothing.`);
  }

  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
};

const theWrongFieldsOf = (
  dump: Uint8Array,
  candidate: Accepted | undefined,
  expected: Fields,
): readonly string[] => {
  if (!candidate) {
    return [`no accepted frame is left for ${JSON.stringify(expected)}`];
  }

  const fields = theFieldsOf(candidate.frame);

  return Object.entries(expected)
    .filter(([name, value]) => fields[name] !== value)
    .map(
      ([name, value]) =>
        `${thePlaceOf(dump, candidate)}: ${name} is ${String(fields[name])}, expected ${String(value)}`,
    );
};

const stated = (fields: Fields): Fields =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));

const theSamplesOf = ({ sequence, mpuStatus, bmpStatus }: SampleRun): readonly Fields[] =>
  inARun(...sequence).map((seq) => stated({ seq, mpuStatus, bmpStatus }));

const theIncompleteStatementsOf = (runs: readonly SampleRun[]): readonly string[] =>
  runs.flatMap(({ sequence: [first, last], intervalBeforeMs, intervalsMs }, index) => [
    ...(intervalsMs && last - first + 1 < THE_FEWEST_FRAMES_WITH_INTERVALS
      ? [`the expectation states intervals inside ${first} to ${last}, a run too short for them`]
      : []),
    ...(intervalBeforeMs !== undefined && runs[index - 1]?.sequence[1] !== first - 1
      ? [`the expectation states an interval before ${first}, and no run ends at ${first - 1}`]
      : []),
  ]);

const theSamplesOfEach = (runs: readonly SampleRun[], samples: readonly Sample[]) => {
  let start = 0;

  return runs.map((run) => {
    const end = start + inARun(...run.sequence).length;
    const held = { run, frames: samples.slice(start, end), before: samples[start - 1] };

    start = end;

    return held;
  });
};

const theDiagsOf = ({ uptimesS, fields }: DiagRun): readonly Fields[] =>
  uptimesS === "unstated"
    ? [fields]
    : inARun(...uptimesS).map((uptimeS) => ({ ...fields, uptimeS }));

const pairedDifferences = (
  dump: Uint8Array,
  accepted: readonly Accepted[],
  expected: readonly Fields[],
): readonly string[] => [
  ...expected.flatMap((fields, index) => theWrongFieldsOf(dump, accepted[index], fields)),
  ...accepted
    .slice(expected.length)
    .map((candidate) => `${thePlaceOf(dump, candidate)}: accepted, and no row speaks of it`),
];

const theWrongEndsOf = (
  dump: Uint8Array,
  frames: readonly Sample[],
  run: SampleRun,
): readonly string[] =>
  [
    [frames[0], stated({ mpuTimeMs: run.firstMpuTimeMs, bmpTimeMs: run.firstBmpTimeMs })] as const,
    [
      frames.at(-1),
      stated({ mpuTimeMs: run.lastMpuTimeMs, bmpTimeMs: run.lastBmpTimeMs }),
    ] as const,
  ].flatMap(([frame, times]) => theWrongFieldsOf(dump, frame, times));

const theWrongLagsOf = (
  dump: Uint8Array,
  frames: readonly Sample[],
  { bmpLagMs }: SampleRun,
): readonly string[] =>
  bmpLagMs === undefined
    ? []
    : frames.flatMap((candidate) =>
        theWrongFieldsOf(dump, candidate, {
          bmpTimeMs: candidate.frame.mpuTimeMs + bmpLagMs,
        }),
      );

const theAllowedIntervalsOf = (
  stated: Intervals,
  intervals: readonly number[],
): readonly (readonly number[])[] => {
  if ("first" in stated) {
    return intervals.map((_, index) => [index === 0 ? stated.first : stated.others]);
  }

  const phase = Math.max(
    intervals.findIndex((interval) => interval !== stated.others),
    0,
  );

  return intervals.map((_, index) => {
    if (index % 10 !== phase % 10) {
      return [stated.others];
    }

    return index < 10 && stated.firstTenth !== undefined ? [stated.firstTenth] : stated.everyTenth;
  });
};

const theWrongIntervalsOf = (
  dump: Uint8Array,
  frames: readonly Sample[],
  before: Sample | undefined,
  { intervalBeforeMs, intervalsMs }: SampleRun,
): readonly string[] => {
  const theIntervalAt = (index: number): number =>
    (frames[index]?.frame.mpuTimeMs ?? Number.NaN) -
    ((index === 0 ? before : frames[index - 1])?.frame.mpuTimeMs ?? Number.NaN);
  const inside = frames.slice(1).map((_, index) => theIntervalAt(index + 1));
  const allowed = [
    intervalBeforeMs === undefined ? undefined : [intervalBeforeMs],
    ...(intervalsMs ? theAllowedIntervalsOf(intervalsMs, inside) : []),
  ];

  return frames.flatMap((candidate, index) => {
    const interval = theIntervalAt(index);
    const expected = allowed[index];

    return expected === undefined || expected.includes(interval)
      ? []
      : [
          `${thePlaceOf(dump, candidate)}: SAMPLE ${candidate.frame.seq} comes ${interval} ms after the one before it, expected ${expected.join(" or ")}`,
        ];
  });
};

const theSampleDifferencesOf = (
  dump: Uint8Array,
  candidates: readonly Candidate[],
  { samples: runs }: DumpExpectation,
): readonly string[] => {
  const samples = acceptedOf(candidates).filter(
    (candidate): candidate is Sample => candidate.frame.type === "SAMPLE",
  );

  return [
    ...theIncompleteStatementsOf(runs),
    ...pairedDifferences(dump, samples, runs.flatMap(theSamplesOf)),
    ...theSamplesOfEach(runs, samples).flatMap(({ run, frames, before }) => [
      ...theWrongEndsOf(dump, frames, run),
      ...theWrongLagsOf(dump, frames, run),
      ...theWrongIntervalsOf(dump, frames, before, run),
    ]),
  ];
};

const theDiagDifferencesOf = (
  dump: Uint8Array,
  candidates: readonly Candidate[],
  { diags }: DumpExpectation,
): readonly string[] =>
  pairedDifferences(dump, ofType(candidates, "DIAG"), diags.flatMap(theDiagsOf));

const theCalibDifferencesOf = (
  dump: Uint8Array,
  candidates: readonly Candidate[],
  { calibOffsets }: DumpExpectation,
): readonly string[] => {
  const calibs = ofType(candidates, "CALIB");
  const offsets = calibs.map(({ offset }) => offset);

  return [
    ...(isDeepStrictEqual(offsets, calibOffsets)
      ? []
      : [`CALIB frames stand at ${offsets.join(", ")}, expected ${calibOffsets.join(", ")}`]),
    ...calibs.flatMap((candidate) => theWrongFieldsOf(dump, candidate, THE_REFERENCE_CALIB.fields)),
  ];
};

const theNamedDifferencesOf = (
  dump: Uint8Array,
  candidates: readonly Candidate[],
  { named }: DumpExpectation,
): readonly string[] =>
  named.flatMap(({ offset, fields }) => {
    const candidate = acceptedOf(candidates).find((accepted) => accepted.offset === offset);

    return candidate
      ? theWrongFieldsOf(dump, candidate, fields)
      : [`at byte ${offset} no frame is accepted, expected ${JSON.stringify(fields)}`];
  });

const shown = (value: unknown): string => inspect(value, { breakLength: Infinity, depth: null });

export const theDivergencesOf = (
  dump: Uint8Array,
  candidates: readonly Candidate[],
  results: readonly unknown[],
): readonly string[] => [
  ...theFirstOf(
    candidates.flatMap((candidate, index) =>
      isDeepStrictEqual(results[index], candidate)
        ? []
        : [
            `${thePlaceOf(dump, candidate)}: now ${shown(results[index])}, before ${shown(candidate)}`,
          ],
    ),
  ),
  ...theFirstOf(
    results.slice(candidates.length).map((result) => `one result too many: ${shown(result)}`),
  ),
];

export const theDifferencesOf = (
  dump: Uint8Array,
  candidates: readonly Candidate[],
  expectation: DumpExpectation,
): readonly string[] =>
  theFirstOf([
    ...theSampleDifferencesOf(dump, candidates, expectation),
    ...theDiagDifferencesOf(dump, candidates, expectation),
    ...theCalibDifferencesOf(dump, candidates, expectation),
    ...theNamedDifferencesOf(dump, candidates, expectation),
  ]);

export const theValidBmpMeasurementsOf = (candidates: readonly Candidate[]): number =>
  acceptedOf(candidates).filter(
    ({ frame }) => frame.type === "SAMPLE" && frame.bmpStatus === "VALID",
  ).length;

export const theRefusalsOf = (
  dump: Uint8Array,
  candidates: readonly Candidate[],
): readonly string[] =>
  candidates.flatMap((candidate) =>
    candidate.outcome === "accepted"
      ? []
      : [`${candidate.outcome}, ${candidate.reason}: ${thePlaceOf(dump, candidate)}`],
  );

export const theExpectedRefusalsOf = (
  dump: Uint8Array,
  { refused }: DumpExpectation,
): readonly string[] =>
  refused.map(([offset, length, reason]) => {
    const outcome =
      reason === "unsupported-version" || reason === "unknown-type" ? "skipped" : "rejected";

    return `${outcome}, ${reason}: ${thePlaceOf(dump, { offset, length })}`;
  });
