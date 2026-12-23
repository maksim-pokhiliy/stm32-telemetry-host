import { existsSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { clean } from "./clean.mjs";
import { aDirectory } from "./staging.mjs";

const made = [];

const aTree = (files) => {
  const directory = aDirectory(files);

  made.push(directory);

  return directory.root;
};

afterEach(() => {
  for (const directory of made.splice(0)) {
    directory.remove();
  }
});

describe("the clean", () => {
  it("removes what an install or a build leaves, at any depth, and reports each", () => {
    const root = aTree({
      "node_modules/pkg/index.js": "",
      "apps/dashboard/dist/server.js": "",
      "apps/dashboard/node_modules/pkg/index.js": "",
      "packages/protocol/dist/index.js": "",
      "coverage/index.html": "",
    });
    const removed = [];

    clean(root, (directory) => {
      removed.push(path.relative(root, directory));
    });

    expect(removed.toSorted()).toStrictEqual([
      "apps/dashboard/dist",
      "apps/dashboard/node_modules",
      "coverage",
      "node_modules",
      "packages/protocol/dist",
    ]);
    expect(existsSync(path.join(root, "apps/dashboard/dist"))).toBe(false);
  });
});

describe("the trees left by the clean", () => {
  it("keeps the sources and never walks into the history", () => {
    const root = aTree({
      "apps/dashboard/src/app.tsx": "",
      "apps/dashboard/build.config.ts": "",
      ".git/node_modules/kept": "",
    });
    const removed = [];

    clean(root, (directory) => {
      removed.push(directory);
    });

    expect(removed).toStrictEqual([]);
    expect(existsSync(path.join(root, "apps/dashboard/src/app.tsx"))).toBe(true);
    expect(existsSync(path.join(root, ".git/node_modules/kept"))).toBe(true);
  });

  it("never walks into the runs' evidence under .feature-dev, and still cleans beside it", () => {
    const root = aTree({
      ".feature-dev/run/tmp/package/dist/index.js": "",
      ".feature-dev/run/tmp/coverage/index.html": "",
      ".feature-dev/design-system/project/build/kept": "",
      "node_modules/pkg/index.js": "",
    });
    const removed = [];

    clean(root, (directory) => {
      removed.push(path.relative(root, directory));
    });

    expect(removed).toStrictEqual(["node_modules"]);
    expect(existsSync(path.join(root, ".feature-dev/run/tmp/package/dist/index.js"))).toBe(true);
    expect(existsSync(path.join(root, ".feature-dev/run/tmp/coverage/index.html"))).toBe(true);
    expect(existsSync(path.join(root, ".feature-dev/design-system/project/build/kept"))).toBe(true);
  });

  it("never walks into the recorded dumps or the private notes", () => {
    const root = aTree({ "dumps/coverage/kept.bin": "", "initiatives/dist/kept.md": "" });
    const removed = [];

    clean(root, (directory) => {
      removed.push(directory);
    });

    expect(removed).toStrictEqual([]);
    expect(existsSync(path.join(root, "initiatives/dist/kept.md"))).toBe(true);
  });

  it("does nothing where the directory does not exist", () => {
    const removed = [];

    clean(path.join(aTree({}), "absent"), (directory) => {
      removed.push(directory);
    });

    expect(removed).toStrictEqual([]);
  });
});
