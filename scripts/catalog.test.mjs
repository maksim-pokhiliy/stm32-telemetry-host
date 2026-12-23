import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { breachesOf, readWorkspace, THE_FAMILIES_THAT_MOVE_TOGETHER } from "./catalog.mjs";
import { aDirectory } from "./staging.mjs";

const THE_REPOSITORY = path.resolve(import.meta.dirname, "..");

const A_SOUND_CATALOG = {
  react: "19.3.1",
  "react-dom": "19.3.1",
  typescript: "6.0.3",
  vitest: "5.1.0",
  "@vitest/coverage-v8": "5.1.0",
};

const aManifest = (fields) => ({
  file: "apps/bridge/package.json",
  manifest: { name: "bridge", ...fields },
});

const A_SOUND_MANIFEST = aManifest({
  dependencies: { react: "catalog:", "@telemetry/protocol": "workspace:*" },
  devDependencies: { vitest: "catalog:" },
});

const breachesWith = ({ catalog = {}, manifest = A_SOUND_MANIFEST }) => {
  const held = { ...A_SOUND_CATALOG, ...catalog };
  const theRest = aManifest({
    devDependencies: Object.fromEntries(Object.keys(held).map((name) => [name, "catalog:"])),
  });

  return breachesOf({ catalog: held, manifests: [manifest, theRest] });
};

describe("the discipline of the catalog: sound entries", () => {
  it("finds nothing in a sound workspace", () => {
    expect(breachesWith({})).toStrictEqual([]);
  });

  it.each(["^19.3.1", "~19.3.1", "19.x", "latest", ">=19", "19.3", "19.3.1 - 20.0.0"])(
    "refuses %j as a version in the catalog",
    (version) => {
      const breaches = breachesWith({ catalog: { zod: version } });

      expect(breaches).toHaveLength(1);
      expect(breaches[0]).toContain(`zod as "${version}"`);
    },
  );

  it("takes a prerelease that is written exactly", () => {
    expect(breachesWith({ catalog: { zod: "5.0.0-rc.2" } })).toStrictEqual([]);
  });

  it.each(["dependencies", "devDependencies", "optionalDependencies"])(
    "refuses a version written into %s past the catalog",
    (field) => {
      const breaches = breachesWith({ manifest: aManifest({ [field]: { zod: "4.6.7" } }) });

      expect(breaches).toHaveLength(1);
      expect(breaches[0]).toContain(`apps/bridge/package.json asks for zod as "4.6.7" in ${field}`);
    },
  );

  it("refuses a named catalog, since one default catalog holds every version", () => {
    const breaches = breachesWith({
      manifest: aManifest({ dependencies: { react: "catalog:legacy" } }),
    });

    expect(breaches).toHaveLength(1);
  });

  it("leaves a peer range alone, which states what a package accepts and installs nothing", () => {
    expect(
      breachesWith({ manifest: aManifest({ peerDependencies: { eslint: "^10.0.0" } }) }),
    ).toStrictEqual([]);
  });
});

describe("the discipline of the catalog: dependency contracts", () => {
  it("refuses an entry no package installs", () => {
    const breaches = breachesOf({
      catalog: { react: "19.3.1", zod: "4.6.7" },
      manifests: [aManifest({ dependencies: { react: "catalog:" } })],
    });

    expect(breaches).toHaveLength(1);
    expect(breaches[0]).toContain("the catalog holds zod");
  });

  it("refuses two versions inside a family that moves together", () => {
    const breaches = breachesWith({ catalog: { "react-dom": "19.3.0" } });

    expect(breaches).toHaveLength(1);
    expect(breaches[0]).toContain("react 19.3.1, react-dom 19.3.0");
  });

  it.each(THE_FAMILIES_THAT_MOVE_TOGETHER)("holds %s and %s to one version", (first, second) => {
    const breaches = breachesOf({
      catalog: { [first]: "4.1.0", [second]: "4.2.0" },
      manifests: [aManifest({ dependencies: { [first]: "catalog:", [second]: "catalog:" } })],
    });

    expect(breaches).toHaveLength(1);
    expect(breaches[0]).toContain("one version");
  });

  it("does not ask a family for the members the catalog does not hold yet", () => {
    expect(breachesWith({ catalog: { tailwindcss: "4.3.5" } })).toStrictEqual([]);
  });

  it.each([
    ["typescript", "6.1.0"],
    ["typescript", "7.0.2"],
    ["@types/node", "26.0.0"],
  ])("refuses %s %s, a line held back for a named condition", (name, version) => {
    const breaches = breachesWith({ catalog: { [name]: version } });

    expect(breaches).toHaveLength(1);
    expect(breaches[0]).toContain(`${name} as ${version}`);
    expect(breaches[0]).toContain("until");
  });
});

describe("the discipline of the catalog: repository workspace", () => {
  it("holds in this repository", () => {
    const workspace = readWorkspace(THE_REPOSITORY);

    expect(workspace.manifests.map((entry) => entry.file)).toContain("apps/bridge/package.json");
    expect(Object.keys(workspace.catalog)).toContain("typescript");
    expect(breachesOf(workspace)).toStrictEqual([]);
  });
});

describe("the reading of a workspace", () => {
  const made = [];

  const aWorkspace = (files) => {
    const directory = aDirectory(files);

    made.push(directory);

    return directory.root;
  };

  afterEach(() => {
    for (const directory of made.splice(0)) {
      directory.remove();
    }
  });

  it("takes the root manifest and one for every package the patterns name", () => {
    const root = aWorkspace({
      "pnpm-workspace.yaml": "packages:\n  - apps/*\n  - packages/*\ncatalog:\n  zod: 4.6.7\n",
      "package.json": JSON.stringify({ name: "root" }),
      "apps/bridge/package.json": JSON.stringify({
        name: "bridge",
        dependencies: { zod: "^4.0.0" },
      }),
      "packages/protocol/package.json": JSON.stringify({ name: "@telemetry/protocol" }),
      "packages/notes/README.md": "a directory that is not a package",
    });
    const workspace = readWorkspace(root);

    expect(workspace.catalog).toStrictEqual({ zod: "4.6.7" });
    expect(workspace.manifests.map((entry) => entry.file)).toStrictEqual([
      "package.json",
      "apps/bridge/package.json",
      "packages/protocol/package.json",
    ]);
    expect(breachesOf(workspace)).toHaveLength(1);
  });

  it("refuses a pattern it cannot read, so that no package goes unchecked in silence", () => {
    const root = aWorkspace({
      "pnpm-workspace.yaml": "packages:\n  - apps/**\ncatalog: {}\n",
      "package.json": JSON.stringify({ name: "root" }),
    });

    expect(() => readWorkspace(root)).toThrow("apps/**");
  });
});
