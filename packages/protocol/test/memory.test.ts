import process from "node:process";
import v8 from "node:v8";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { createFrameReceiver } from "../src/index.ts";

const A_CHUNK = 64 * 1024;

const THE_CHUNKS = 1024;

const THE_MEMORY_ALLOWED = 8 * 1024 * 1024;

const THE_SWEEPS_THAT_FREE_A_BUFFER = 2;

const THE_TIME_THE_STREAM_TAKES_IN_MS = 60_000;

const theCollector = (): (() => void) => {
  v8.setFlagsFromString("--expose_gc");
  const collect: unknown = vm.runInNewContext("gc");

  if (typeof collect !== "function") {
    throw new Error("This process gives no garbage collector, so nothing can be measured.");
  }

  return () => {
    for (let sweep = 0; sweep < THE_SWEEPS_THAT_FREE_A_BUFFER; sweep += 1) {
      Reflect.apply(collect, undefined, []);
    }
  };
};

describe("a stream without a zero", () => {
  it(
    "costs a receiver no memory for 64 MiB, and its whole length is known at the end",
    () => {
      const collect = theCollector();
      const theMemoryHeld = () => {
        collect();
        const { heapUsed, arrayBuffers } = process.memoryUsage();

        return heapUsed + arrayBuffers;
      };
      const { push, end } = createFrameReceiver();
      const before = theMemoryHeld();
      let candidates = 0;

      for (let chunk = 0; chunk < THE_CHUNKS; chunk += 1) {
        candidates += push(new Uint8Array(A_CHUNK).fill(0x41)).length;
      }

      expect(theMemoryHeld() - before).toBeLessThan(THE_MEMORY_ALLOWED);
      expect(candidates).toBe(0);
      expect(end()).toStrictEqual({
        outcome: "unfinished",
        offset: 0,
        length: THE_CHUNKS * A_CHUNK,
      });
    },
    THE_TIME_THE_STREAM_TAKES_IN_MS,
  );
});
