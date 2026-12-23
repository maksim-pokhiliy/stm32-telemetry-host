import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { parse } from "yaml";

const THE_WORKSPACE_FILE = "pnpm-workspace.yaml";

const THE_MANIFEST = "package.json";

const EVERY_DIRECTORY_OF_ONE_PARENT = /^(?<parent>[^!*?[\]{}()]+)\/\*$/;

export const THE_FIELDS_THAT_INSTALL = ["dependencies", "devDependencies", "optionalDependencies"];

export function theMemberParentsOf(root) {
  const file = path.join(root, THE_WORKSPACE_FILE);

  if (!existsSync(file)) {
    return [];
  }

  const patterns = parse(readFileSync(file, "utf8"))?.packages;

  if (!Array.isArray(patterns)) {
    throw new Error(`${THE_WORKSPACE_FILE} names no list of packages, so no member can be read`);
  }

  const parents = patterns.map((pattern) => ({
    pattern,
    parent: EVERY_DIRECTORY_OF_ONE_PARENT.exec(String(pattern))?.groups?.parent,
  }));
  const unread = parents.filter(({ parent }) => parent === undefined);

  if (unread.length > 0) {
    throw new Error(
      `${THE_WORKSPACE_FILE} lists ${unread.map(({ pattern }) => pattern).join(", ")}: the members are read from patterns of the form "directory/*" only`,
    );
  }

  return parents.map(({ parent }) => parent);
}

function theMemberDirectoriesUnder(root, parent) {
  const directory = path.join(root, parent);

  if (!existsSync(directory)) {
    return [];
  }

  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.posix.join(parent, entry.name))
    .filter((member) => existsSync(path.join(root, member, THE_MANIFEST)));
}

function theManifestOf(root, file) {
  try {
    const manifest = JSON.parse(readFileSync(path.join(root, file), "utf8"));

    if (manifest === null || typeof manifest !== "object" || Array.isArray(manifest)) {
      throw new TypeError(`${THE_MANIFEST} holds no object`);
    }

    return manifest;
  } catch (error) {
    throw new Error(`${file} cannot be read, so the members of the workspace cannot be listed`, {
      cause: error,
    });
  }
}

function theMemberIn(root, directory) {
  const manifest = theManifestOf(root, path.posix.join(directory, THE_MANIFEST));

  return {
    directory,
    name: manifest.name,
    scripts: manifest.scripts ?? {},
    dependencies: [
      ...new Set(THE_FIELDS_THAT_INSTALL.flatMap((field) => Object.keys(manifest[field] ?? {}))),
    ],
  };
}

export function theMembersOf(root) {
  return theMemberParentsOf(root)
    .flatMap((parent) => theMemberDirectoriesUnder(root, parent))
    .toSorted()
    .map((directory) => theMemberIn(root, directory));
}
