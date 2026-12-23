import console from "node:console";
import { readdirSync, rmSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const WHAT_A_BUILD_OR_AN_INSTALL_LEAVES = new Set(["node_modules", "dist", ".turbo", "coverage"]);

const THE_TREES_LEFT_ALONE = new Set([".git", ".feature-dev", "dumps", "initiatives"]);

const directoriesOf = (directory) => {
  try {
    return readdirSync(directory, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  } catch {
    return [];
  }
};

export const clean = (directory, report) => {
  for (const entry of directoriesOf(directory)) {
    const full = path.join(directory, entry.name);

    if (WHAT_A_BUILD_OR_AN_INSTALL_LEAVES.has(entry.name)) {
      rmSync(full, { recursive: true, force: true });
      report(full);
    } else if (!THE_TREES_LEFT_ALONE.has(entry.name)) {
      clean(full, report);
    }
  }
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  clean(".", (removed) => {
    console.log("removed", removed);
  });
}
