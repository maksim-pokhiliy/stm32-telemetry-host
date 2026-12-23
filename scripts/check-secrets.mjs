import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const PASSED = 0;

const REFUSED = 1;

const THE_LARGEST_FILE_READ_IN_BYTES = 256_000_000;

const THE_STAND_IN_CREDENTIALS = [/^(?:mqtt|ws)s?:\/\/(?:user|username):(?:pass|password)@/];

export const THE_SHAPES_OF_A_SECRET = [
  {
    name: "broker URL with credentials",
    regex: /\b(?:mqtt|ws)s?:\/\/[^\s:/@]+:[^\s/@]+@/,
  },
  {
    name: "OpenAI or Anthropic API key",
    regex: /\b(?:sk-(?:proj-)?[A-Za-z0-9_-]{20,}|sk-ant-[A-Za-z0-9_-]{20,})/,
  },
  { name: "GitHub token", regex: /\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}/ },
  { name: "AWS access key id", regex: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/ },
  {
    name: "JWT-shaped token",
    regex: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  },
  {
    name: "Private key block",
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/,
  },
  { name: "Slack token", regex: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  {
    name: "Vercel deploy hook",
    regex: /api\.vercel\.com\/v1\/integrations\/deploy\/prj_[A-Za-z0-9]+\/[A-Za-z0-9]+/,
  },
];

const A_SECRET_NAMED_ASSIGNMENT =
  /^[ \t]*(?:export[ \t]+)?((?:[A-Z][A-Z0-9]*_)*(?:API_KEY|SECRET_KEY|ACCESS_KEY|PRIVATE_KEY|ENCRYPTION_KEY|SIGNING_KEY|API_TOKEN|ACCESS_TOKEN|AUTH_TOKEN|REFRESH_TOKEN|SECRET|PASSWORD|PASSWD))[ \t]*=[ \t]*(\S[^\n]*)$/gm;

const A_PASSWORD_WRITTEN_IN_CODE = /\bpassword["']?\s*[:=]\s*(["'`])([^"'`\s]+)\1/gi;

const A_NAME_MEANT_TO_BE_PUBLIC = /^VITE_/;

const A_TEMPLATE_FILE = /\.(?:example|sample|template|dist|tpl)$/i;

const A_VALUE_FILLED_IN_LATER = /^(?:<[^>]*>|\$\{[^}]*\}|\$[A-Za-z_]\w*|%[A-Za-z0-9_]+%)$/;

const A_REPEATED_FILLER = /^(?:x{3,}|\.{3,}|\*{3,}|-{3,}|_{3,}|0+)$/i;

const A_PLACEHOLDER_WORD =
  /^(?:change[-_]?me|change[-_]?this|placeholder|example|sample|dummy|fake|todo|tbd|fixme|redacted|secret|password|token|none|null|your[-_]?(?:key|api|token|secret|value)(?:[-_]?here)?|your[-_].*)$/i;

const A_WORD_OF_A_PHRASE = /^[A-Za-z]{1,10}$/;

const THE_FEWEST_WORDS_IN_A_PHRASE = 3;

const THE_FILES_THAT_HOLD_THE_SHAPES = new Set([
  "scripts/check-secrets.mjs",
  "scripts/check-secrets.test.mjs",
]);

const THE_TREES_NOT_SCANNED = new Set(["node_modules", ".turbo", "dist", ".git"]);

const isStandIn = (sample) => THE_STAND_IN_CREDENTIALS.some((standIn) => standIn.test(sample));

const isAPhrase = (value) => {
  const words = value.split(/[-_]/);

  return (
    words.length >= THE_FEWEST_WORDS_IN_A_PHRASE &&
    words.every((word) => A_WORD_OF_A_PHRASE.test(word))
  );
};

export const isTemplateFile = (file) => A_TEMPLATE_FILE.test(file);

export const isPlaceholderValue = (raw) => {
  const value = raw
    .trim()
    .replace(/^["'`]|["'`]$/g, "")
    .trim();

  return (
    value.length === 0 ||
    /\s/.test(value) ||
    A_VALUE_FILLED_IN_LATER.test(value) ||
    A_REPEATED_FILLER.test(value) ||
    A_PLACEHOLDER_WORD.test(value) ||
    isAPhrase(value)
  );
};

const lineOf = (content, index) => content.slice(0, index).split("\n").length;

const shapedSecrets = (content) =>
  THE_SHAPES_OF_A_SECRET.flatMap(({ name, regex }) =>
    [...content.matchAll(new RegExp(regex.source, "g"))]
      .filter((match) => !isStandIn(match[0]))
      .map((match) => ({ name, line: lineOf(content, match.index) })),
  );

const namedSecrets = (content) =>
  [...content.matchAll(A_SECRET_NAMED_ASSIGNMENT)]
    .filter(
      ([, name, value]) =>
        !A_NAME_MEANT_TO_BE_PUBLIC.test(name) && !isPlaceholderValue(value) && !isStandIn(value),
    )
    .map((match) => ({
      name: `secret-named assignment (${match[1]})`,
      line: lineOf(content, match.index),
    }));

const passwordsInCode = (content) =>
  [...content.matchAll(A_PASSWORD_WRITTEN_IN_CODE)]
    .filter(([, , value]) => !isPlaceholderValue(value))
    .map((match) => ({ name: "password written in code", line: lineOf(content, match.index) }));

export const scanContent = (content, { isTemplate = false } = {}) => [
  ...shapedSecrets(content),
  ...(isTemplate ? [] : [...namedSecrets(content), ...passwordsInCode(content)]),
];

const isScanned = (file) =>
  !THE_FILES_THAT_HOLD_THE_SHAPES.has(file) &&
  !file.split("/").some((segment) => THE_TREES_NOT_SCANNED.has(segment));

const scanFile = (file, read) => {
  try {
    const content = read(file);

    return content === null
      ? { findings: [], unread: [] }
      : {
          findings: scanContent(content, { isTemplate: isTemplateFile(file) }).map((finding) => ({
            file,
            ...finding,
          })),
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
        "A false positive is settled in scripts/check-secrets.mjs, by a stand-in or a narrower shape.",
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

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exitCode = run({
    all: process.argv.slice(2).includes("--all"),
    repository: repositoryAt(process.cwd()),
    report: (lines) => {
      process.stderr.write(`\n${lines.join("\n")}\n`);
    },
  });
}
