import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { aDirectory } from "./staging.mjs";

const THE_REPOSITORY = path.resolve(import.meta.dirname, "..");

const THE_CRUISER = path.join(
  THE_REPOSITORY,
  "node_modules/dependency-cruiser/bin/dependency-cruiser.mjs",
);

const THE_RULES = path.join(THE_REPOSITORY, ".dependency-cruiser.cjs");

const A_MANIFEST = JSON.stringify({ name: "sample", type: "module" });

const THE_TREE = {
  "package.json": A_MANIFEST,
  "node_modules/yaml/package.json": JSON.stringify({ name: "yaml", main: "index.js" }),
  "node_modules/yaml/index.js": "",
  "scripts/tool.mjs": "export const tool = 1;",
  "apps/one/package.json": A_MANIFEST,
  "apps/one/src/sound.ts": 'export { own } from "./own.ts";',
  "apps/one/src/own.ts": "export const own = 1;",
  "apps/one/src/circle-a.ts": 'import "./circle-b.ts";',
  "apps/one/src/circle-b.ts": 'import "./circle-a.ts";',
  "apps/one/src/other-app.ts": 'import "../../two/src/index.ts";',
  "apps/one/src/by-path.ts": 'import "../../../packages/kit/src/index.ts";',
  "apps/one/src/undeclared.ts": 'import "yaml";',
  "apps/one/src/takes-a-test.ts": 'import "./own.test.ts";',
  "apps/one/src/own.test.ts": "export const sample = 1;",
  "apps/one/src/reads-lint.ts": 'import "../../../packages/eslint-config/base.js";',
  "apps/two/package.json": A_MANIFEST,
  "apps/two/src/index.ts": "export const two = 2;",
  "packages/kit/package.json": A_MANIFEST,
  "packages/kit/src/index.ts": "export const kit = 1;",
  "packages/kit/src/takes-an-app.ts": 'import "../../../apps/two/src/index.ts";',
  "packages/kit/src/takes-a-script.ts": 'import "../../../scripts/tool.mjs";',
  "packages/eslint-config/package.json": A_MANIFEST,
  "packages/eslint-config/base.js": "export const config = [];",
};

const THE_TIME_A_CRUISE_TAKES_IN_MS = 30_000;

describe("the boundaries between the members", () => {
  let tree;
  let violations;

  beforeAll(() => {
    tree = aDirectory(THE_TREE);

    const { stdout } = spawnSync(
      process.execPath,
      [THE_CRUISER, "--config", THE_RULES, "--output-type", "json", "apps", "packages", "scripts"],
      { cwd: tree.root, encoding: "utf8" },
    );

    violations = JSON.parse(stdout).summary.violations.map(({ from, rule }) => ({
      from,
      rule: rule.name,
    }));
  }, THE_TIME_A_CRUISE_TAKES_IN_MS);

  afterAll(() => {
    tree.remove();
  });

  it.each([
    ["no-circular", "apps/one/src/circle-a.ts"],
    ["members-stay-in-the-workspace", "apps/one/src/other-app.ts"],
    ["members-stay-in-the-workspace", "packages/kit/src/takes-a-script.ts"],
    ["applications-import-packages-by-name", "apps/one/src/by-path.ts"],
    ["packages-do-not-import-apps", "packages/kit/src/takes-an-app.ts"],
    ["only-lint-configs-read-the-lint-presets", "apps/one/src/reads-lint.ts"],
    ["dependencies-are-declared", "apps/one/src/undeclared.ts"],
    ["tests-are-not-imported", "apps/one/src/takes-a-test.ts"],
  ])("are held by %s, which stops %s", (rule, from) => {
    expect(violations).toContainEqual({ from, rule });
  });

  it("let a module read its own files", () => {
    expect(violations.filter(({ from }) => from === "apps/one/src/sound.ts")).toStrictEqual([]);
  });
});
