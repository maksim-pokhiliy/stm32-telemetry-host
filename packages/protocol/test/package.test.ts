import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

import { describe, expect, it } from "vitest";

import {
  THE_PACKAGE,
  theComplaintsAbout,
  theProgramOfTheSources,
} from "./support/planted-source.ts";

const THE_TIME_A_COLD_COMPILER_TAKES_IN_MS = 30_000;

const A_READER_OF_THE_NAMES = `import * as protocol from "@telemetry/protocol";
process.stdout.write(JSON.stringify(Object.keys(protocol).toSorted()));`;

const A_SOURCE_OF_THE_LANGUAGE_ALONE = `export const lengthOf = (bytes: Uint8Array): number =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).byteLength;
`;

const A_SOURCE_OF_THE_PACKAGE = /^src\/(?!.*\.(?:test|spec|config)\.ts$).+\.ts$/;

const THE_FIELDS_OF_RUNTIME_DEPENDENCIES = [
  "dependencies",
  "peerDependencies",
  "optionalDependencies",
];

describe("the package @telemetry/protocol", () => {
  it("is imported by its name in plain Node, from its TypeScript source, with its two functions", () => {
    const said = execFileSync(
      process.execPath,
      ["--input-type=module", "--eval", A_READER_OF_THE_NAMES],
      { cwd: THE_PACKAGE, encoding: "utf8" },
    );

    expect(JSON.parse(said)).toStrictEqual(["createFrameReceiver", "readFrame"]);
  });

  it("has no dependency at run time", () => {
    const manifest = JSON.parse(
      readFileSync(path.join(THE_PACKAGE, "package.json"), "utf8"),
    ) as object;

    expect(
      Object.keys(manifest).filter((field) => THE_FIELDS_OF_RUNTIME_DEPENDENCIES.includes(field)),
    ).toStrictEqual([]);
  });
});

describe("the sources of the package", () => {
  it.each([
    {
      stranger: "Buffer",
      source: "export const held = Buffer.alloc(1);\n",
      complaint: /Cannot find name 'Buffer'/,
    },
    {
      stranger: "node:fs",
      source: 'import { readFileSync } from "node:fs";\n\nexport const read = readFileSync;\n',
      complaint: /Cannot find (?:name|module) 'node:fs'/,
    },
    {
      stranger: "window",
      source: "export const held = window.location;\n",
      complaint: /Cannot find name 'window'/,
    },
  ])(
    "do not compile with $stranger in them",
    ({ source, complaint }) => {
      expect(theComplaintsAbout(source)).toStrictEqual([expect.stringMatching(complaint)]);
    },
    THE_TIME_A_COLD_COMPILER_TAKES_IN_MS,
  );

  it(
    "compile with Uint8Array and DataView in them",
    () => {
      expect(theComplaintsAbout(A_SOURCE_OF_THE_LANGUAGE_ALONE)).toStrictEqual([]);
    },
    THE_TIME_A_COLD_COMPILER_TAKES_IN_MS,
  );

  it("are a program of their own, with no config and no test in it", () => {
    const { fileNames, errors } = theProgramOfTheSources();
    const files = fileNames.map((file) =>
      path.relative(THE_PACKAGE, file).split(path.sep).join("/"),
    );

    expect(errors).toStrictEqual([]);
    expect(files).toContain("src/index.ts");
    expect(files.filter((file) => !A_SOURCE_OF_THE_PACKAGE.test(file))).toStrictEqual([]);
  });
});
