import { execFileSync } from "node:child_process";
import path from "node:path";
import process from "node:process";

import { describe, expect, it } from "vitest";

import { startupLine } from "./startup-line.ts";

const THE_ENTRY = path.resolve(import.meta.dirname, "main.ts");

describe("the bridge", () => {
  it("runs from its TypeScript source, with no build before it", () => {
    const said = execFileSync(process.execPath, [THE_ENTRY], { encoding: "utf8" });

    expect(said).toBe(`${startupLine(process.versions.node)}\n`);
  });
});
