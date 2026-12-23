import { globSync, readFileSync } from "node:fs";
import path from "node:path";

import { type Candidate, createFrameReceiver, type UnfinishedTail } from "../../src/index.ts";

import { THE_DIAG_DUMPS } from "./diag-dumps.ts";
import { type DumpExpectation } from "./expectation.ts";
import { THE_RECOVERY_DUMPS } from "./recovery-dumps.ts";
import { THE_TEXT_AND_SAMPLE_DUMPS } from "./sample-dumps.ts";
import { THE_SENSOR_DUMPS } from "./sensor-dumps.ts";

const THE_DUMPS = path.resolve(import.meta.dirname, "../../../../dumps/m6");

export interface Reading {
  readonly candidates: readonly Candidate[];
  readonly tail: UnfinishedTail | undefined;
}

export const theExpectations: ReadonlyMap<string, DumpExpectation> = new Map(
  Object.entries({
    ...THE_TEXT_AND_SAMPLE_DUMPS,
    ...THE_RECOVERY_DUMPS,
    ...THE_DIAG_DUMPS,
    ...THE_SENSOR_DUMPS,
  }),
);

export const theDumpFiles: readonly string[] = globSync("**/*.bin", { cwd: THE_DUMPS })
  .map((file) => file.split(path.sep).join("/"))
  .toSorted();

export const theDumpFilesWithFrames: readonly string[] = theDumpFiles.filter((file) => {
  const { SAMPLE, DIAG, CALIB } = theExpectations.get(file)?.accepted ?? {};

  return SAMPLE !== 0 || DIAG !== 0 || CALIB !== 0;
});

export const theBytesOf = (file: string): Uint8Array => readFileSync(path.join(THE_DUMPS, file));

export const theExpectationOf = (file: string): DumpExpectation => {
  const expectation = theExpectations.get(file);

  if (!expectation) {
    throw new Error(`${file} has no expectation: write one from its row in the README beside it.`);
  }

  return expectation;
};

export const readInPieces = (bytes: Uint8Array, sizes: readonly number[]): Reading => {
  const receiver = createFrameReceiver();
  const candidates: Candidate[] = [];
  let start = 0;
  let turn = 0;

  while (start < bytes.length) {
    const size = sizes[turn % sizes.length] ?? bytes.length;

    candidates.push(...receiver.push(bytes.subarray(start, start + size)));
    start += size;
    turn += 1;
  }

  return { candidates, tail: receiver.end() };
};

const theReadings = new Map<string, Reading>();

export const theReadingOf = (file: string): Reading => {
  const dump = theBytesOf(file);
  const reading = theReadings.get(file) ?? readInPieces(dump, [dump.length]);

  theReadings.set(file, reading);

  return reading;
};

export const thePlacesBetweenZerosOf = (
  bytes: Uint8Array,
): readonly { readonly offset: number; readonly length: number }[] => {
  const zeros = [...bytes.entries()].flatMap(([at, byte]) => (byte === 0 ? [at] : []));

  return zeros
    .map((zero, index) => {
      const offset = (zeros[index - 1] ?? -1) + 1;

      return { offset, length: zero - offset };
    })
    .filter(({ length }) => length > 0);
};
