import { spawnSync } from "node:child_process";
import { chmodSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";

import { describe, expect, it } from "vitest";

import { theLintGroupsOf } from "./staged-lint.mjs";
import { aDirectory } from "./staging.mjs";

const THE_SCRIPT = resolve(import.meta.dirname, "staged-lint.mjs");
const THE_FLAGS_OF_THE_HOOK = [
  "-c",
  "eslint.config.mjs",
  "--fix",
  "--max-warnings",
  "0",
  "--no-warn-ignored",
];
const A_LINT_SCRIPT = "eslint -c eslint.config.mjs . --max-warnings 0";
const THE_FIRST_FAILURE = 23;
const A_LATER_FAILURE = 7;
const AN_ESLINT_THAT_SAYS_WHERE_AND_WHAT =
  'pwd\nprintf \'%s\\n\' "$@"\nif [ -f status ]; then exit "$(cat status)"; fi';

const aMember = (directory, scripts = { lint: A_LINT_SCRIPT }) => ({
  directory,
  name: directory,
  scripts,
  dependencies: [],
});

const theManifestOf = (scripts) => JSON.stringify({ scripts });

function theEntryIn(files, eslint) {
  const tree = aDirectory({
    "pnpm-workspace.yaml": "packages:\n  - apps/*\n  - packages/*\n",
    "apps/site/package.json": theManifestOf({ lint: A_LINT_SCRIPT }),
    "apps/site/status": String(THE_FIRST_FAILURE),
    "packages/core/package.json": theManifestOf({ lint: A_LINT_SCRIPT }),
    "packages/core/status": String(A_LATER_FAILURE),
    "packages/settings/package.json": theManifestOf({}),
    ...(eslint && { "node_modules/.bin/eslint": `#!/bin/sh\n${eslint}\n` }),
  });

  try {
    if (eslint) {
      chmodSync(resolve(tree.root, "node_modules/.bin/eslint"), 0o755);
    }

    const result = spawnSync(process.execPath, [THE_SCRIPT, ...files], {
      cwd: tree.root,
      encoding: "utf8",
    });

    return { ...result, root: tree.root };
  } finally {
    tree.remove();
  }
}

describe("the staged files grouped by the member that lints them", () => {
  it("groups each file under the lint member whose directory is its longest prefix", () => {
    const members = [
      aMember("apps/site"),
      aMember("apps/site/legacy"),
      aMember("packages/ui"),
      aMember("packages/ui-kit"),
    ];

    expect(
      theLintGroupsOf(
        [
          "apps/site/legacy/old.ts",
          "packages/ui-kit/kit.ts",
          "apps/site/page.tsx",
          "packages/ui/a.ts",
        ],
        members,
      ),
    ).toStrictEqual([
      { directory: "apps/site", files: ["page.tsx"] },
      { directory: "apps/site/legacy", files: ["old.ts"] },
      { directory: "packages/ui", files: ["a.ts"] },
      { directory: "packages/ui-kit", files: ["kit.ts"] },
    ]);
  });

  it("keeps a file under no lint member for the root", () => {
    const members = [aMember("apps/site"), aMember("packages/settings", {})];

    expect(
      theLintGroupsOf(
        ["eslint.config.mjs", "packages/settings/tool.js", "apps/site/page.tsx", "scripts/x.mjs"],
        members,
      ),
    ).toStrictEqual([
      { directory: "apps/site", files: ["page.tsx"] },
      { directory: "", files: ["eslint.config.mjs", "packages/settings/tool.js", "scripts/x.mjs"] },
    ]);
  });

  it("leaves out a group with no file", () => {
    const members = [aMember("apps/site"), aMember("packages/ui")];

    expect(theLintGroupsOf(["packages/ui/a.ts"], members)).toStrictEqual([
      { directory: "packages/ui", files: ["a.ts"] },
    ]);
    expect(theLintGroupsOf([], members)).toStrictEqual([]);
  });

  it("makes each path relative to its member", () => {
    expect(
      theLintGroupsOf(
        ["packages/ui/src/actions/button/button.tsx", "scripts/tool.mjs"],
        [aMember("packages/ui")],
      ),
    ).toStrictEqual([
      { directory: "packages/ui", files: ["src/actions/button/button.tsx"] },
      { directory: "", files: ["scripts/tool.mjs"] },
    ]);
  });
});

describe("the pre-commit's lint of the staged files", () => {
  it("lints each group from its member's directory with its config and reports the first failure", () => {
    const { root, status, stdout } = theEntryIn(
      ["root.mjs", "packages/core/src/x.ts", "packages/settings/tool.js", "apps/site/page.tsx"],
      AN_ESLINT_THAT_SAYS_WHERE_AND_WHAT,
    );

    expect(stdout.trimEnd().split("\n")).toStrictEqual([
      resolve(root, "apps/site"),
      ...THE_FLAGS_OF_THE_HOOK,
      "--",
      "page.tsx",
      resolve(root, "packages/core"),
      ...THE_FLAGS_OF_THE_HOOK,
      "--",
      "src/x.ts",
      root,
      ...THE_FLAGS_OF_THE_HOOK,
      "--",
      "root.mjs",
      "packages/settings/tool.js",
    ]);
    expect(status).toBe(THE_FIRST_FAILURE);
  });

  it("hands ESLint a staged file whose name reads as an option as a file", () => {
    const { root, stdout } = theEntryIn(
      ["packages/core/--config=lax.mjs"],
      AN_ESLINT_THAT_SAYS_WHERE_AND_WHAT,
    );

    expect(stdout.trimEnd().split("\n")).toStrictEqual([
      resolve(root, "packages/core"),
      ...THE_FLAGS_OF_THE_HOOK,
      "--",
      "--config=lax.mjs",
    ]);
  });

  it.each([
    { cause: "ENOENT", eslint: undefined },
    { cause: "SIGTERM", eslint: 'kill -TERM "$$"' },
  ])("fails and names $cause when ESLint cannot lint", ({ cause, eslint }) => {
    const { status, stderr } = theEntryIn(["root.mjs"], eslint);

    expect(status).toBe(1);
    expect(stderr).toContain(cause);
  });
});
