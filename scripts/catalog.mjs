import { readFileSync } from "node:fs";
import path from "node:path";

import { parse } from "yaml";

import { THE_FIELDS_THAT_INSTALL, theMembersOf } from "./members.mjs";

const AN_EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

const FROM_THE_CATALOG = "catalog:";

const FROM_THE_WORKSPACE = "workspace:*";

export const THE_FAMILIES_THAT_MOVE_TOGETHER = [
  ["react", "react-dom"],
  ["vitest", "@vitest/coverage-v8", "@vitest/browser-playwright"],
  ["turbo", "eslint-plugin-turbo"],
  ["tailwindcss", "@tailwindcss/vite"],
  ["@commitlint/cli", "@commitlint/config-conventional"],
];

export const THE_LINES_HELD = [
  { name: "typescript", line: "6.0.", until: "typescript-eslint accepts a later TypeScript" },
  { name: "@types/node", line: "24.", until: "the runtime moves past Node 24" },
];

const rangesInTheCatalog = (catalog) =>
  Object.entries(catalog)
    .filter(([, version]) => !AN_EXACT_VERSION.test(String(version)))
    .map(
      ([name, version]) =>
        `the catalog gives ${name} as "${version}": a version in the catalog is exact, with no range and no tag`,
    );

const versionsPastTheCatalog = (manifests) =>
  manifests.flatMap(({ file, manifest }) =>
    THE_FIELDS_THAT_INSTALL.flatMap((field) =>
      Object.entries(manifest[field] ?? {})
        .filter(([, spec]) => spec !== FROM_THE_CATALOG && spec !== FROM_THE_WORKSPACE)
        .map(
          ([name, spec]) =>
            `${file} asks for ${name} as "${spec}" in ${field}: a dependency is "catalog:" or "workspace:*", and its version lives in the catalog`,
        ),
    ),
  );

const familiesApart = (catalog) =>
  THE_FAMILIES_THAT_MOVE_TOGETHER.map((family) => family.filter((name) => name in catalog))
    .filter((present) => new Set(present.map((name) => catalog[name])).size > 1)
    .map(
      (present) =>
        `${present.map((name) => `${name} ${catalog[name]}`).join(", ")}: these move together and carry one version`,
    );

const linesLeft = (catalog) =>
  THE_LINES_HELD.filter(
    ({ name, line }) => name in catalog && !String(catalog[name]).startsWith(line),
  ).map(
    ({ name, line, until }) =>
      `the catalog gives ${name} as ${catalog[name]}: it stays on ${line}x until ${until}`,
  );

const entriesNobodyUses = ({ catalog, manifests }) => {
  const used = new Set(
    manifests.flatMap(({ manifest }) =>
      THE_FIELDS_THAT_INSTALL.flatMap((field) => Object.keys(manifest[field] ?? {})),
    ),
  );

  return Object.keys(catalog)
    .filter((name) => !used.has(name))
    .map(
      (name) =>
        `the catalog holds ${name}, which no package installs: an entry comes with the change that first uses it`,
    );
};

export const breachesOf = ({ catalog, manifests }) => [
  ...rangesInTheCatalog(catalog),
  ...versionsPastTheCatalog(manifests),
  ...familiesApart(catalog),
  ...linesLeft(catalog),
  ...entriesNobodyUses({ catalog, manifests }),
];

const readManifest = (root, file) => ({
  file,
  manifest: JSON.parse(readFileSync(path.join(root, file), "utf8")),
});

export const readWorkspace = (root) => ({
  catalog: parse(readFileSync(path.join(root, "pnpm-workspace.yaml"), "utf8")).catalog,
  manifests: [
    "package.json",
    ...theMembersOf(root).map(({ directory }) => `${directory}/package.json`),
  ].map((file) => readManifest(root, file)),
});
