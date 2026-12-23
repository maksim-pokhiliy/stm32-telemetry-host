import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";

import { describe, expect, it } from "vitest";

const THE_REPOSITORY = resolve(import.meta.dirname, "..");

const theNodeFile = readFileSync(resolve(THE_REPOSITORY, ".nvmrc"), "utf8");

const { engines } = JSON.parse(readFileSync(resolve(THE_REPOSITORY, "package.json"), "utf8"));

describe("the Node that .nvmrc names", () => {
  it("is one line, an exact version of Node 24", () => {
    expect(theNodeFile).toMatch(/^24\.\d+\.\d+\n$/u);
  });

  it("is the Node this run stands on, here and in CI", () => {
    expect(process.versions.node).toBe(theNodeFile.trim());
  });

  it("belongs to a line the root manifest caps, so that no host picks a later one", () => {
    expect(engines.node).toMatch(/^>=24(?:\.\d+){0,2} <25$/u);
  });
});
