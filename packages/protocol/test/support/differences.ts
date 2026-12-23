import { inspect, isDeepStrictEqual } from "node:util";

import { type Candidate, type Frame } from "../../src/index.ts";

import { hexOf } from "./bytes.ts";
import { type DiagRun, type DumpExpectation, type SampleRun } from "./expectation.ts";
import { THE_REFERENCE_CALIB } from "./frames.ts";

type Accepted = Extract<Candidate, { outcome: "accepted" }>;

type Fields = Readonly<Record<string, unknown>>;

const THE_DIFFERENCES_SHOWN = 10;

const THE_BYTES_SHOWN = 100;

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

const inARun = (first: number, last: number): readonly number[] =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index);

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

const theTimesOf = (run: SampleRun): readonly (number | undefined)[] => {
  const [first, last] = run.sequence;

  return inARun(first, last).map((_, index) => {
    if (index === 0) {
      return run.firstMpuTimeMs;
    }

    return run.firstMpuTimeMs !== undefined && run.intervalsMs
      ? run.firstMpuTimeMs + run.intervalsMs.first + (index - 1) * run.intervalsMs.others
      : undefined;
  });
};

const theSamplesOf = (run: SampleRun): readonly Fields[] => {
  const [first, last] = run.sequence;
  const times = theTimesOf(run);

  return inARun(first, last).map((seq, index) =>
    stated({
      seq,
      mpuStatus: run.mpuStatus,
      bmpStatus: run.bmpStatus,
      mpuTimeMs: seq === last && index > 0 ? (run.lastMpuTimeMs ?? times[index]) : times[index],
      bmpTimeMs: seq === first ? run.firstBmpTimeMs : seq === last ? run.lastBmpTimeMs : undefined,
    }),
  );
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

const theWrongLagsOf = (
  dump: Uint8Array,
  samples: readonly Accepted[],
  runs: readonly SampleRun[],
): readonly string[] =>
  runs
    .flatMap(({ sequence: [first, last], bmpLagMs }) => inARun(first, last).map(() => bmpLagMs))
    .flatMap((lag, index) => {
      const candidate = samples[index];

      if (lag === undefined || candidate?.frame.type !== "SAMPLE") {
        return [];
      }

      const { mpuTimeMs } = candidate.frame;

      return theWrongFieldsOf(dump, candidate, { bmpTimeMs: mpuTimeMs + lag });
    });

const theSampleDifferencesOf = (
  dump: Uint8Array,
  candidates: readonly Candidate[],
  { samples: runs }: DumpExpectation,
): readonly string[] => {
  const samples = ofType(candidates, "SAMPLE");

  return [
    ...pairedDifferences(dump, samples, runs.flatMap(theSamplesOf)),
    ...theWrongLagsOf(dump, samples, runs),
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
