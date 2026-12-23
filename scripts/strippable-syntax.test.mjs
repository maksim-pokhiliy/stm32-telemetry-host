import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { theMembersOf } from "./members.mjs";
import { aDirectory } from "./staging.mjs";

const THE_REPOSITORY = resolve(import.meta.dirname, "..");
const THE_REFUSED_SAMPLE = `export enum Tone {
  Ink = "ink",
}

export class Holder {
  constructor(private readonly value: string) {}

  read(): string {
    return this.value;
  }
}
`;
const members = theMembersOf(THE_REPOSITORY)
  .map(({ directory }) => directory)
  .filter((member) => existsSync(join(THE_REPOSITORY, member, "tsconfig.json")));
const THE_LIBRARY = new Map();
const THE_TIME_A_COLD_COMPILER_TAKES_IN_MS = 30_000;

const theLanguageOf = (languageVersionOrOptions) =>
  typeof languageVersionOrOptions === "object"
    ? [languageVersionOrOptions.languageVersion, languageVersionOrOptions.impliedNodeFormat]
    : [languageVersionOrOptions];

function aHostThatKeepsTheLibrary(options, samplePath) {
  const host = ts.createCompilerHost(options);
  const parse = host.getSourceFile.bind(host);

  host.getSourceFile = (file, language, ...rest) => {
    if (file === samplePath) {
      return parse(file, language, ...rest);
    }

    const key = JSON.stringify([file, ...theLanguageOf(language)]);
    const kept = THE_LIBRARY.get(key) ?? parse(file, language, ...rest);

    if (kept) {
      THE_LIBRARY.set(key, kept);
    }

    return kept;
  };

  return host;
}

describe("the syntax Node strips", () => {
  let tree;

  beforeEach(() => {
    tree = aDirectory({ "sample.mts": THE_REFUSED_SAMPLE });
  });

  afterEach(() => {
    tree.remove();
  });

  it("finds a member with a tsconfig in the tree", () => {
    expect(members).not.toHaveLength(0);
  });

  it.each(members)(
    "refuses an enum and a parameter property under %s/tsconfig.json",
    (member) => {
      const directory = join(THE_REPOSITORY, member);
      const configPath = join(directory, "tsconfig.json");
      const { config, error } = ts.readConfigFile(configPath, ts.sys.readFile);

      expect(error).toBeUndefined();
      const { errors, options } = ts.parseJsonConfigFileContent(
        config,
        ts.sys,
        directory,
        { noEmit: true },
        configPath,
      );

      expect(errors).toStrictEqual([]);
      expect.soft(options.erasableSyntaxOnly).toBe(true);
      const samplePath = join(tree.root, "sample.mts");
      const program = ts.createProgram({
        rootNames: [samplePath],
        options,
        host: aHostThatKeepsTheLibrary(options, samplePath),
      });
      const sample = program.getSourceFile(samplePath);

      expect(sample).toBeDefined();
      const diagnostics = [
        ...program.getSyntacticDiagnostics(sample),
        ...program.getSemanticDiagnostics(sample),
      ].map(({ code, start }) => ({
        code,
        line: sample.getLineAndCharacterOfPosition(start).line + 1,
      }));

      expect(diagnostics).toStrictEqual([
        { code: 1294, line: 1 },
        { code: 1294, line: 6 },
      ]);
    },
    THE_TIME_A_COLD_COMPILER_TAKES_IN_MS,
  );
});
