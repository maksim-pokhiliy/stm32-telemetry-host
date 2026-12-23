import { readFrame } from "../../src/index.ts";

export const theWrongAnswersOver256Values = (
  frameWith: (value: number) => Uint8Array,
  expected: (value: number) => string,
): readonly string[] =>
  Array.from({ length: 256 }, (_, value) => {
    const verdict = readFrame(frameWith(value));

    return { value, answer: verdict.outcome === "accepted" ? "accepted" : verdict.reason };
  })
    .filter(({ value, answer }) => answer !== expected(value))
    .map(({ value, answer }) => `${value} is ${answer}, expected ${expected(value)}`);
