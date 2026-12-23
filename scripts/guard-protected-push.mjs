import process from "node:process";
import { text } from "node:stream/consumers";

const PASSED = 0;

const REFUSED = 1;

const THE_FIELDS_AFTER_THE_LOCAL_REF = 3;

const THE_LONG_LIVED_BRANCHES = new Set(["refs/heads/main"]);

const THE_SHA_OF_A_DELETION = /^0+$/;

export const refusedUpdates = (whatGitIsAboutToPush) =>
  whatGitIsAboutToPush
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [localSha, remoteRef] = line.split(/\s+/).slice(-THE_FIELDS_AFTER_THE_LOCAL_REF);

      return {
        branch: remoteRef.replace(/^refs\/heads\//, ""),
        remoteRef,
        deletes: THE_SHA_OF_A_DELETION.test(localSha),
      };
    })
    .filter(({ remoteRef }) => THE_LONG_LIVED_BRANCHES.has(remoteRef));

export const run = (whatGitIsAboutToPush, report) => {
  const refused = refusedUpdates(whatGitIsAboutToPush);

  if (refused.length === 0) {
    return PASSED;
  }

  report([
    ...refused.map(({ branch, deletes }) =>
      deletes
        ? `PUSH GUARD: refused. This push deletes ${branch}, a long-lived branch.`
        : `PUSH GUARD: refused. This push writes to ${branch} directly.`,
    ),
    "Work reaches a long-lived branch through a pull request: push a work branch and open one.",
  ]);

  return REFUSED;
};

if (import.meta.main) {
  process.exitCode = run(await text(process.stdin), (lines) => {
    process.stderr.write(`\n${lines.join("\n")}\n`);
  });
}
