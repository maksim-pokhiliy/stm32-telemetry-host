import { existsSync, globSync } from "node:fs";
import { join, resolve } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { theMembersOf } from "./members.mjs";
import { aDirectory } from "./staging.mjs";

const THE_REPOSITORY = resolve(import.meta.dirname, "..");

const THE_WORKSPACE = "packages:\n  - packages/*\n  - apps/*\n";

const aManifest = (fields) => JSON.stringify(fields);

describe("the members of a workspace", () => {
  const made = [];

  const aWorkspace = (files) => {
    const directory = aDirectory(files);

    made.push(directory);

    return directory.root;
  };

  const theDirectoriesOf = (root) => theMembersOf(root).map(({ directory }) => directory);

  afterEach(() => {
    for (const directory of made.splice(0)) {
      directory.remove();
    }
  });

  it("reads every member under each pattern of the workspace", () => {
    const root = aWorkspace({
      "pnpm-workspace.yaml": THE_WORKSPACE,
      "package.json": aManifest({ name: "root" }),
      "packages/notes/package.json": aManifest({ name: "@sample/notes" }),
      "apps/site/package.json": aManifest({ name: "site" }),
      "packages/clock/package.json": aManifest({ name: "@sample/clock" }),
    });

    expect(theMembersOf(root).map(({ directory, name }) => ({ directory, name }))).toStrictEqual([
      { directory: "apps/site", name: "site" },
      { directory: "packages/clock", name: "@sample/clock" },
      { directory: "packages/notes", name: "@sample/notes" },
    ]);
  });

  it("gives no member when the workspace has no file", () => {
    const root = aWorkspace({
      "packages/clock/package.json": aManifest({ name: "@sample/clock" }),
    });

    expect(theMembersOf(root)).toStrictEqual([]);
  });

  it("gives no member for a pattern whose directory does not exist", () => {
    const root = aWorkspace({
      "pnpm-workspace.yaml": THE_WORKSPACE,
      "apps/site/package.json": aManifest({ name: "site" }),
    });

    expect(theDirectoriesOf(root)).toStrictEqual(["apps/site"]);
  });

  it.each(["apps/**", "packages/**/*", "tools/*/*", "apps/site", "!packages/legacy/*"])(
    "refuses a pattern it cannot expand, naming it: %s",
    (pattern) => {
      const root = aWorkspace({
        "pnpm-workspace.yaml": `packages:\n  - packages/*\n  - "${pattern}"\n`,
        "packages/clock/package.json": aManifest({ name: "@sample/clock" }),
      });

      expect(() => theMembersOf(root)).toThrow(pattern);
    },
  );

  it.each(["catalog:\n  zod: 4.6.7\n", "packages: apps/*\n", ""])(
    "refuses a workspace file that lists no patterns, naming the file: %j",
    (workspace) => {
      const root = aWorkspace({ "pnpm-workspace.yaml": workspace });

      expect(() => theMembersOf(root)).toThrow("pnpm-workspace.yaml");
    },
  );

  it("leaves out a directory with no manifest", () => {
    const root = aWorkspace({
      "pnpm-workspace.yaml": THE_WORKSPACE,
      "packages/clock/package.json": aManifest({ name: "@sample/clock" }),
      "packages/notes/README.md": "a directory that is not a package",
      "packages/README.md": "a file beside the packages",
      "packages/clock/nested/package.json": aManifest({ name: "@sample/nested" }),
    });

    expect(theDirectoriesOf(root)).toStrictEqual(["packages/clock"]);
  });

  it.each(["{", "null", "[]", '"@sample/broken"', "1", "true"])(
    "refuses a member whose manifest does not parse to an object, naming it: %s",
    (manifest) => {
      const root = aWorkspace({
        "pnpm-workspace.yaml": THE_WORKSPACE,
        "packages/clock/package.json": aManifest({ name: "@sample/clock" }),
        "packages/broken/package.json": manifest,
      });

      expect(() => theMembersOf(root)).toThrow("packages/broken/package.json");
    },
  );

  it("names a member's scripts and every kind of dependency", () => {
    const root = aWorkspace({
      "pnpm-workspace.yaml": THE_WORKSPACE,
      "packages/clock/package.json": aManifest({
        name: "@sample/clock",
        scripts: { lint: "eslint .", test: "vitest run" },
        dependencies: { "@sample/notes": "workspace:*", zod: "catalog:" },
        devDependencies: { vitest: "catalog:", zod: "catalog:" },
        optionalDependencies: { fsevents: "catalog:" },
        peerDependencies: { react: "catalog:" },
      }),
      "packages/notes/package.json": aManifest({ name: "@sample/notes" }),
    });

    expect(theMembersOf(root)).toStrictEqual([
      {
        directory: "packages/clock",
        name: "@sample/clock",
        scripts: { lint: "eslint .", test: "vitest run" },
        dependencies: ["@sample/notes", "zod", "vitest", "fsevents"],
      },
      { directory: "packages/notes", name: "@sample/notes", scripts: {}, dependencies: [] },
    ]);
  });
});

describe("the members of this repository", () => {
  it("finds this repository's members", () => {
    const members = theMembersOf(THE_REPOSITORY);
    const linted = members
      .filter(({ scripts }) => Object.hasOwn(scripts, "lint"))
      .map(({ directory }) => directory);

    expect(linted).toEqual(
      expect.arrayContaining(["apps/bridge", "apps/dashboard", "packages/eslint-config"]),
    );
    expect(members.map(({ directory }) => directory)).toContain("packages/typescript-config");
    expect(linted).not.toContain("packages/typescript-config");
  });

  it("lints every member that holds code, and type-checks every one with a tsconfig", () => {
    const holdsCode = (directory) =>
      globSync("**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}", {
        cwd: join(THE_REPOSITORY, directory),
        exclude: ["**/node_modules/**", "dist/**"],
      }).length > 0;
    const scriptsMissing = theMembersOf(THE_REPOSITORY).flatMap(({ directory, scripts }) => [
      ...(holdsCode(directory) && !scripts.lint ? [`${directory}: lint`] : []),
      ...(existsSync(join(THE_REPOSITORY, directory, "tsconfig.json")) && !scripts["check-types"]
        ? [`${directory}: check-types`]
        : []),
    ]);

    expect(scriptsMissing).toStrictEqual([]);
  });

  it("holds no member inside another member's directory", () => {
    const directories = theMembersOf(THE_REPOSITORY).map(({ directory }) => directory);

    expect(
      directories.filter((inner) => directories.some((outer) => inner.startsWith(`${outer}/`))),
    ).toStrictEqual([]);
  });
});
