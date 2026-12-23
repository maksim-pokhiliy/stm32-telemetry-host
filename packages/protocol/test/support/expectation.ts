import {
  type Candidate,
  type DiagFrame,
  type SensorStatus,
  type UnfinishedTail,
} from "../../src/index.ts";

type Reason = Exclude<Candidate, { outcome: "accepted" }>["reason"];

export type Range = readonly [first: number, last: number];

export type Intervals =
  | { readonly first: number; readonly others: number }
  | {
      readonly firstTenth?: number;
      readonly everyTenth: readonly number[];
      readonly others: number;
    };

export interface SampleRun {
  readonly sequence: Range;
  readonly mpuStatus?: SensorStatus;
  readonly bmpStatus?: SensorStatus;
  readonly firstMpuTimeMs?: number;
  readonly lastMpuTimeMs?: number;
  readonly firstBmpTimeMs?: number;
  readonly lastBmpTimeMs?: number;
  readonly intervalBeforeMs?: number;
  readonly intervalsMs?: Intervals;
  readonly bmpLagMs?: number;
}

export interface DiagRun {
  readonly uptimesS: Range | "unstated";
  readonly fields: Partial<Omit<DiagFrame, "bytes" | "type" | "version">>;
}

export interface NamedFrame {
  readonly offset: number;
  readonly fields: Readonly<Record<string, number | string>>;
}

export interface DumpExpectation {
  readonly accepted: Readonly<Record<"SAMPLE" | "DIAG" | "CALIB", number>>;
  readonly samples: readonly SampleRun[];
  readonly diags: readonly DiagRun[];
  readonly calibOffsets: readonly number[];
  readonly named: readonly NamedFrame[];
  readonly refused: readonly (readonly [offset: number, length: number, reason: Reason])[];
  readonly validBmpMeasurements?: number;
  readonly tail?: UnfinishedTail;
}

export const BOTH_VALID = { mpuStatus: "VALID", bmpStatus: "VALID" } as const;

export const BOTH_NOT_READY = { mpuStatus: "NOT_READY", bmpStatus: "NOT_READY" } as const;

export const EVERY_100_MS = { first: 100, others: 100 } as const;

export const NO_FAILED_READ = {
  mpuNack: 0,
  mpuTimeout: 0,
  mpuBus: 0,
  mpuOther: 0,
  mpuCompError: 0,
  bmpNack: 0,
  bmpTimeout: 0,
  bmpBus: 0,
  bmpOther: 0,
  bmpCompError: 0,
} as const;

export const TEN_READS_OF_EACH = { mpuOk: 10, bmpOk: 10 } as const;

export const BOTH_READY = { mpuReady: 1, bmpReady: 1 } as const;

export const AN_UNDISTURBED_SECOND = {
  ...BOTH_READY,
  ...TEN_READS_OF_EACH,
  ...NO_FAILED_READ,
  recover: 0,
  busClear: 0,
} as const;

export const undisturbed = (uptimesS: DiagRun["uptimesS"]): DiagRun => ({
  uptimesS,
  fields: AN_UNDISTURBED_SECOND,
});

export const aDump = (
  accepted: Partial<DumpExpectation["accepted"]>,
  stated: Partial<Omit<DumpExpectation, "accepted">>,
): DumpExpectation => ({
  accepted: { SAMPLE: 0, DIAG: 0, CALIB: 0, ...accepted },
  samples: [],
  diags: [],
  calibOffsets: [],
  named: [],
  refused: [],
  ...stated,
});

export const anUnfinishedTail = (offset: number, length: number): UnfinishedTail => ({
  outcome: "unfinished",
  offset,
  length,
});
