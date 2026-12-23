import { execFileSync } from "node:child_process";
import path from "node:path";

import { describe, expect, it } from "vitest";

const THE_REPOSITORY = path.resolve(import.meta.dirname, "..");

const A_TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/;

const THE_PLACES_A_PROJECT_READS = [
  /^apps\/bridge\/src\/.+\.test\.ts$/,
  /^apps\/dashboard\/src\/.+\.test\.tsx?$/,
  /^packages\/eslint-config\/.+\.test\.js$/,
  /^packages\/protocol\/test\/.+\.test\.ts$/,
  /^scripts\/.+\.test\.mjs$/,
];

describe("the test files of the repository", () => {
  it("all stand where a test project reads them, so that none is skipped in silence", () => {
    const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
      cwd: THE_REPOSITORY,
      encoding: "utf8",
    })
      .split("\n")
      .filter((file) => A_TEST_FILE.test(file));

    expect(files).not.toHaveLength(0);
    expect(
      files.filter((file) => !THE_PLACES_A_PROJECT_READS.some((place) => place.test(file))),
    ).toStrictEqual([]);
  });
});
