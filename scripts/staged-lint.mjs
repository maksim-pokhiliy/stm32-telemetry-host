import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import process from "node:process";

import { theMembersOf } from "./members.mjs";

const THE_ROOT = "";

const THE_ESLINT = "node_modules/.bin/eslint";

const THE_ARGUMENTS = [
  "-c",
  "eslint.config.mjs",
  "--fix",
  "--max-warnings",
  "0",
  "--no-warn-ignored",
];

function theOwnerOf(file, directories) {
  return directories
    .filter((directory) => file.startsWith(`${directory}/`))
    .reduce((owner, directory) => (directory.length > owner.length ? directory : owner), THE_ROOT);
}

function thePathInside(directory, file) {
  return directory === THE_ROOT ? file : file.slice(directory.length + 1);
}

export function theLintGroupsOf(files, members) {
  const directories = members
    .filter(({ scripts }) => Object.hasOwn(scripts, "lint"))
    .map(({ directory }) => directory);
  const owned = files.map((file) => ({ file, owner: theOwnerOf(file, directories) }));

  return [...directories, THE_ROOT]
    .map((directory) => ({
      directory,
      files: owned
        .filter(({ owner }) => owner === directory)
        .map(({ file }) => thePathInside(directory, file)),
    }))
    .filter((group) => group.files.length > 0);
}

function theStatusOfLinting(group, repository) {
  const where = group.directory === THE_ROOT ? "." : group.directory;
  const { status, error, signal } = spawnSync(
    resolve(repository, THE_ESLINT),
    [...THE_ARGUMENTS, "--", ...group.files],
    { cwd: resolve(repository, group.directory), stdio: "inherit" },
  );

  if (error) {
    process.stderr.write(`staged-lint: could not start ESLint in ${where}: ${error.message}\n`);

    return 1;
  }

  if (signal) {
    process.stderr.write(`staged-lint: ESLint in ${where} was terminated by ${signal}.\n`);

    return 1;
  }

  return status;
}

function lintTheStagedFiles(files, repository) {
  const statuses = theLintGroupsOf(files, theMembersOf(repository)).map((group) =>
    theStatusOfLinting(group, repository),
  );

  return statuses.find((status) => status !== 0) ?? 0;
}

if (import.meta.main) {
  process.exitCode = lintTheStagedFiles(process.argv.slice(2), process.cwd());
}
