import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";

export const aDirectory = (files = {}) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "telemetry-rail-"));

  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), content);
  }

  return {
    root,
    write: (file, content) => {
      writeFileSync(path.join(root, file), content);
    },
    remove: () => {
      rmSync(root, { recursive: true, force: true });
    },
  };
};

export const aRepository = (files = {}) => {
  const directory = aDirectory(files);
  const git = (...args) => execFileSync("git", args, { cwd: directory.root, encoding: "utf8" });

  git("init", "--quiet");

  return { ...directory, git };
};

export const theScript = (script, { cwd, args = [], stdin = "" }) => {
  const { status, stderr, stdout } = spawnSync(process.execPath, [script, ...args], {
    cwd,
    encoding: "utf8",
    input: stdin,
  });

  return { code: status, said: `${stdout}${stderr}` };
};
