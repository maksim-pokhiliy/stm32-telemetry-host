import { describe, expect, it } from "vitest";

import { createFrameReceiver, readFrame } from "../src/index.ts";

import { THE_REFERENCE_CALIB, THE_REFERENCE_DIAG, THE_REFERENCE_SAMPLE } from "./support/frames.ts";

const THE_REFERENCE_FRAMES = [
  { section: "6.5", segmentLength: 47, ...THE_REFERENCE_DIAG },
  { section: "7.4", segmentLength: 29, ...THE_REFERENCE_CALIB },
  { section: "11", segmentLength: 45, ...THE_REFERENCE_SAMPLE },
];

describe.each(THE_REFERENCE_FRAMES)(
  "the reference $fields.type of section $section",
  ({ decoded, wire, fields, segmentLength }) => {
    it("is read from its wire bytes to its decoded bytes and every field of its table", () => {
      expect(createFrameReceiver().push(wire)).toStrictEqual([
        {
          outcome: "accepted",
          offset: 0,
          length: segmentLength,
          frame: { ...fields, bytes: decoded },
        },
      ]);
    });

    it("is read the same from its decoded bytes", () => {
      expect(readFrame(decoded)).toStrictEqual({
        outcome: "accepted",
        frame: { ...fields, bytes: decoded },
      });
    });
  },
);
