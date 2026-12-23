import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";

import { scanContent } from "./secret-findings.mjs";

const PASSED = 0;

const REFUSED = 1;

const THE_LARGEST_FILE_READ_IN_BYTES = 256_000_000;

const THE_FILES_THAT_HOLD_SAMPLES = new Set([
  "scripts/check-secrets.test.mjs",
  "scripts/secret-findings.test.mjs",
]);

const THE_TREES_NOT_SCANNED = new Set(["node_modules", ".turbo", "dist", ".git"]);

const isScanned = (file) =>
  !THE_FILES_THAT_HOLD_SAMPLES.has(file) &&
  !file.split("/").some((segment) => THE_TREES_NOT_SCANNED.has(segment));

const scanFile = (file, read) => {
  try {
    const content = read(file);

    return content === null
      ? { findings: [], unread: [] }
      : {
          findings: scanContent(content, file).map((finding) => ({ file, ...finding })),
          unread: [],
        };
  } catch {
    return { findings: [], unread: [file] };
  }
};

const theReport = ({ findings, unread }) => [
  ...(unread.length > 0
    ? [
        `SECRET SCANNER: refused. ${unread.length} file(s) could not be read, so nothing vouches for them:`,
        ...unread.map((file) => `  - ${file}`),
      ]
    : []),
  ...(findings.length > 0
    ? [
        "SECRET SCANNER: refused. Findings:",
        ...findings.map(({ file, line, name }) => `  - ${file}:${line}: ${name}`),
        "Rotate the secret if it has left this machine, then remove it from the file.",
        "A made-up value is written as a placeholder: <password>, ${PASSWORD} or changeme.",
      ]
    : []),
];

export const run = ({ all, repository, report }) => {
  const files = all ? repository.tracked() : repository.staged();

  if (all && files.length === 0) {
    report([
      "SECRET SCANNER: refused. git lists no tracked file, and a scan of nothing proves nothing.",
    ]);

    return REFUSED;
  }

  const read = all ? repository.contentOnDisk : repository.contentStaged;
  const scans = files.filter(isScanned).map((file) => scanFile(file, read));
  const outcome = {
    findings: scans.flatMap((scan) => scan.findings),
    unread: scans.flatMap((scan) => scan.unread),
  };
  const lines = theReport(outcome);

  if (lines.length === 0) {
    return PASSED;
  }

  report(lines);

  return REFUSED;
};

const listed = (output) => output.split("\0").filter(Boolean);

export const repositoryAt = (root, { largestFileRead = THE_LARGEST_FILE_READ_IN_BYTES } = {}) => {
  const git = (args) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      maxBuffer: largestFileRead,
      stdio: ["ignore", "pipe", "pipe"],
    });

  return {
    staged: () => listed(git(["diff", "--cached", "--name-only", "-z", "--diff-filter=ACMRTUXB"])),
    tracked: () => listed(git(["ls-files", "-z"])),
    contentStaged: (file) => git(["show", `:${file}`]),
    contentOnDisk: (file) => {
      const onDisk = path.join(root, file);

      if (!existsSync(onDisk) || !statSync(onDisk).isFile()) {
        return null;
      }

      if (statSync(onDisk).size > largestFileRead) {
        throw new RangeError(`${file} is larger than the scanner reads`);
      }

      return readFileSync(onDisk, "utf8");
    },
  };
};

if (import.meta.main) {
  process.exitCode = run({
    all: process.argv.slice(2).includes("--all"),
    repository: repositoryAt(process.cwd()),
    report: (lines) => {
      process.stderr.write(`\n${lines.join("\n")}\n`);
    },
  });
}
