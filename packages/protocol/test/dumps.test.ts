import { describe, expect, it } from "vitest";

import { readFrame } from "../src/index.ts";

import {
  acceptedOf,
  theCountsOf,
  theDifferencesOf,
  theDivergencesOf,
  theExpectedRefusalsOf,
  theRefusalsOf,
  theValidBmpMeasurementsOf,
} from "./support/differences.ts";
import {
  readInPieces,
  theBytesOf,
  theDumpFiles,
  theDumpFilesWithFrames,
  theExpectationOf,
  theExpectations,
  thePlacesBetweenZerosOf,
  theReadingOf,
} from "./support/dumps.ts";

const ONE_BYTE_AT_A_TIME = [1];

const UNEVEN_PIECES = [3, 0, 46, 1, 47, 0, 0, 48, 2, 511, 7, 64, 5, 4096];

const THE_COUNTS_OF_VALID_BMP_MEASUREMENTS = [...theExpectations].flatMap(
  ([file, { validBmpMeasurements }]) =>
    validBmpMeasurements === undefined ? [] : [{ file, validBmpMeasurements }],
);

const THE_FIRST_FRAME_AFTER_THE_BREAK_OF_THE_TAPS = 2007;

describe("the dumps of the bench", () => {
  it("have an expectation each, and no expectation is without its file", () => {
    expect([...theExpectations.keys()].toSorted()).toStrictEqual(theDumpFiles);
  });
});

describe.each(theDumpFiles)("the dump %s", (file) => {
  it("gives one candidate for each nonempty segment, at its place, in the order of the stream", () => {
    const places = theReadingOf(file).candidates.map(({ offset, length }) => ({ offset, length }));

    expect(places).toStrictEqual(thePlacesBetweenZerosOf(theBytesOf(file)));
  });

  it("gives as many frames of each type as its row counts", () => {
    expect(theCountsOf(theReadingOf(file).candidates)).toStrictEqual(
      theExpectationOf(file).accepted,
    );
  });

  it("gives the refusals of its row, each with its reason and its place", () => {
    const dump = theBytesOf(file);

    expect(theRefusalsOf(dump, theReadingOf(file).candidates)).toStrictEqual(
      theExpectedRefusalsOf(dump, theExpectationOf(file)),
    );
  });

  it("leaves unfinished what no delimiter ends, and nothing else", () => {
    expect(theReadingOf(file).tail).toStrictEqual(theExpectationOf(file).tail);
  });

  it("reads the same byte by byte and in uneven pieces as it does whole", () => {
    const dump = theBytesOf(file);
    const whole = theReadingOf(file);

    for (const sizes of [ONE_BYTE_AT_A_TIME, UNEVEN_PIECES]) {
      const { candidates, tail } = readInPieces(dump, sizes);

      expect(theDivergencesOf(dump, whole.candidates, candidates)).toStrictEqual([]);
      expect(tail).toStrictEqual(whole.tail);
    }
  });
});

describe.each(theDumpFilesWithFrames)("the frames of %s", (file) => {
  it("hold what the row says of them", () => {
    const { candidates } = theReadingOf(file);

    expect(theDifferencesOf(theBytesOf(file), candidates, theExpectationOf(file))).toStrictEqual(
      [],
    );
  });

  it("are read the same from their own bytes by the entry for decoded frames", () => {
    const accepted = acceptedOf(theReadingOf(file).candidates);
    const readAgain = accepted.map(({ offset, length, frame }) => ({
      offset,
      length,
      ...readFrame(frame.bytes),
    }));

    expect(theDivergencesOf(theBytesOf(file), accepted, readAgain)).toStrictEqual([]);
  });
});

describe("the frames of a disturbed bench", () => {
  it.each(THE_COUNTS_OF_VALID_BMP_MEASUREMENTS)(
    "hold $validBmpMeasurements valid measurements of the BMP280 in $file",
    ({ file, validBmpMeasurements }) => {
      expect(theValidBmpMeasurementsOf(theReadingOf(file).candidates)).toBe(validBmpMeasurements);
    },
  );

  it("show the taps of mpu-dlpf6-tap.bin in the ranges its row gives", () => {
    const taps = acceptedOf(theReadingOf("mpu-dlpf6-tap.bin").candidates).flatMap(({ frame }) =>
      frame.type === "SAMPLE" &&
      frame.mpuStatus === "VALID" &&
      frame.seq >= THE_FIRST_FRAME_AFTER_THE_BREAK_OF_THE_TAPS
        ? [frame]
        : [],
    );
    const accelZ = taps.map((tap) => tap.accelZ);
    const gyroZ = taps.map((tap) => tap.gyroZ);

    expect([Math.min(...accelZ), Math.max(...accelZ)]).toStrictEqual([13154, 13456]);
    expect([Math.min(...gyroZ), Math.max(...gyroZ)]).toStrictEqual([-104, 44]);
  });
});
