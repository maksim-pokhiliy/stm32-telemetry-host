import path from "node:path";

import { describe, expect, it } from "vitest";

import { refusedUpdates, run } from "./guard-protected-push.mjs";
import { theScript } from "./staging.mjs";

const THE_GUARD = path.resolve(import.meta.dirname, "guard-protected-push.mjs");

const PASSED = 0;

const REFUSED = 1;

const A_COMMIT = "1f0e9d8c7b6a5f4e3d2c1b0a9f8e7d6c5b4a3f2e";

const ANOTHER_COMMIT = "2a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d";

const NO_COMMIT = "0".repeat(A_COMMIT.length);

const aPush = (localRef, localSha, remoteRef, remoteSha) =>
  `${localRef} ${localSha} ${remoteRef} ${remoteSha}\n`;

const theRunOf = (stdin) => {
  const lines = [];
  const code = run(stdin, (reported) => {
    lines.push(...reported);
  });

  return { code, said: lines.join("\n") };
};

describe("the guard of the long-lived branches", () => {
  it("lets a work branch through", () => {
    const push = aPush("refs/heads/feat/bridge", A_COMMIT, "refs/heads/feat/bridge", NO_COMMIT);

    expect(theRunOf(push)).toStrictEqual({ code: PASSED, said: "" });
  });

  it("lets a push through when git names no ref, as when everything is up to date", () => {
    expect(theRunOf("").code).toBe(PASSED);
  });

  it("refuses a direct push to main", () => {
    const branch = "main";
    const push = aPush(`refs/heads/${branch}`, A_COMMIT, `refs/heads/${branch}`, ANOTHER_COMMIT);
    const { code, said } = theRunOf(push);

    expect(code).toBe(REFUSED);
    expect(said).toContain(`writes to ${branch} directly`);
    expect(said).toContain("pull request");
  });

  it("refuses a work branch pushed under the name of a long-lived one", () => {
    const push = aPush("refs/heads/feat/bridge", A_COMMIT, "refs/heads/main", ANOTHER_COMMIT);

    expect(theRunOf(push).code).toBe(REFUSED);
  });

  it("refuses the deletion of a long-lived branch and calls it a deletion", () => {
    const { code, said } = theRunOf(aPush("(delete)", NO_COMMIT, "refs/heads/main", A_COMMIT));

    expect(code).toBe(REFUSED);
    expect(said).toContain("deletes main");
  });

  it("reads the remote ref after a local ref that holds a space", () => {
    const push = aPush("HEAD^{/fix the port}", A_COMMIT, "refs/heads/main", ANOTHER_COMMIT);

    expect(theRunOf(push).code).toBe(REFUSED);
  });

  it("refuses the whole push when one of several refs is a long-lived branch", () => {
    const push =
      aPush("refs/heads/feat/bridge", A_COMMIT, "refs/heads/feat/bridge", NO_COMMIT) +
      aPush("refs/heads/main", A_COMMIT, "refs/heads/main", ANOTHER_COMMIT);

    expect(refusedUpdates(push).map((update) => update.branch)).toStrictEqual(["main"]);
    expect(theRunOf(push).code).toBe(REFUSED);
  });

  it.each(["refs/heads/main-plan", "refs/heads/feat/main", "refs/tags/main"])(
    "does not take %s for a long-lived branch",
    (remoteRef) => {
      expect(theRunOf(aPush("refs/heads/work", A_COMMIT, remoteRef, NO_COMMIT)).code).toBe(PASSED);
    },
  );
});

describe("the guard as git runs it, with the refs on its input", () => {
  it("ends with a refusal that the hook passes on to git", () => {
    const stdin = aPush("refs/heads/main", A_COMMIT, "refs/heads/main", ANOTHER_COMMIT);
    const { code, said } = theScript(THE_GUARD, { cwd: import.meta.dirname, stdin });

    expect(code).toBe(REFUSED);
    expect(said).toContain("writes to main directly");
  });

  it("ends clean for a work branch", () => {
    const stdin = aPush("refs/heads/feat/bridge", A_COMMIT, "refs/heads/feat/bridge", NO_COMMIT);

    expect(theScript(THE_GUARD, { cwd: import.meta.dirname, stdin })).toStrictEqual({
      code: PASSED,
      said: "",
    });
  });
});
