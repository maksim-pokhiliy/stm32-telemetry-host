import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  isPlaceholderValue,
  isTemplateFile,
  repositoryAt,
  run,
  scanContent,
} from "./check-secrets.mjs";
import { aRepository as aRepositoryOnDisk, theScript } from "./staging.mjs";

const THE_SCANNER = path.resolve(import.meta.dirname, "check-secrets.mjs");

const PASSED = 0;

const REFUSED = 1;

const A_GITHUB_TOKEN = ["ghp", "Ab12Cd34Ef56Gh78Ij90Kl12Mn34Op56"].join("_");

const A_SECRET_WITHOUT_A_SHAPE = ["9f8e7d6c5b4a3f2e", "1d0c9b8a7f6e5d4c"].join("");

const A_SLACK_TOKEN = ["xoxb", "123456789012", "Ab12Cd34Ef56"].join("-");

const A_BROKER_URL = ["mqtts://bridge", "9f8e7d6c5b4a@broker.example:8883"].join(":");

const A_DEPLOY_HOOK = [
  "https://api.vercel.com/v1",
  "integrations",
  "deploy",
  "prj_Ab12Cd34Ef56Gh78",
  "Zx9Yw8Vu7T",
].join("/");

const namesOf = (content, options) => scanContent(content, options).map((finding) => finding.name);

const firesByName = (content, options) =>
  namesOf(content, options).some((name) => name.startsWith("secret-named"));

const aRepository = ({ staged = {}, tracked = {}, unreadable = [] }) => {
  const read = (files) => (file) => {
    if (unreadable.includes(file)) {
      throw new Error(`cannot read ${file}`);
    }

    return files[file];
  };

  return {
    staged: () => Object.keys(staged),
    tracked: () => Object.keys(tracked),
    contentStaged: read(staged),
    contentOnDisk: read(tracked),
  };
};

const theRunOf = (all, files) => {
  const lines = [];
  const code = run({
    all,
    repository: aRepository(files),
    report: (reported) => {
      lines.push(...reported);
    },
  });

  return { code, said: lines.join("\n") };
};

describe("a value that stands for a secret still to be filled in", () => {
  it.each(["", "  ", "<your-key>", "${AUTH}", "$AUTH_KEY", "%AUTH%", "xxxxxxxx", "----", "000000"])(
    "takes %j as a placeholder",
    (value) => {
      expect(isPlaceholderValue(value)).toBe(true);
    },
  );

  it.each([
    "generate-a-long-random-string",
    "set-me-in-vercel",
    "sk-your-key-here",
    "your_key_here",
    "yourkeyhere",
    "changeme",
    "replace-with-real-key",
    "a random string",
    '"changeme"',
  ])("takes the phrase %j as a placeholder", (value) => {
    expect(isPlaceholderValue(value)).toBe(true);
  });

  it.each([
    "test-9f8e7d6c5b4a3f2e1d0c9b8a",
    "none-9f8e7d6c5b4a3f2e",
    "0123456789abcdef0123456789abcdef",
    "wJalrXUtnFEMIabc123def456",
    "AbCd1234EfGh5678",
  ])("does not take %j as a placeholder", (value) => {
    expect(isPlaceholderValue(value)).toBe(false);
  });
});

describe("a secret known by the name it is assigned to", () => {
  it.each([
    "SECRET_KEY=abcdef1234567890abcdef",
    "ACCESS_KEY=abcdef1234567890",
    "PRIVATE_KEY=abcdef1234567890",
    "AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMIabc123def456",
    "RESEND_API_KEY=0123456789abcdef0123456789abcdef",
    "EMQX_APP_SECRET=deadbeefcafebabe0000",
    "MQTT_PASSWORD=deadbeefcafebabe0000",
    "BRIDGE_MQTT_PASSWORD=hunter2",
    "PASSWORD=hunter2",
    "export GH_ACCESS_TOKEN=deadbeefcafebabe0000",
    "RAILWAY_API_TOKEN=deadbeefcafebabe0000",
    "API_TOKEN=deadbeefcafebabe0000",
  ])("is found in %j", (line) => {
    expect(firesByName(line)).toBe(true);
  });

  it.each([
    "EXAMPLE_TOKEN=abc123",
    "VITE_MQTT_PASSWORD=anything123",
    "MQTT_PASSWORD=<the bridge's password>",
    "SORT_KEY=created_at",
    "CACHE_KEY=user-42",
    "MQTT_URL=mqtts://broker.example:8883",
    "EMQX_APP_SECRET=generate-a-long-random-string",
    "OPENAI_API_KEY=sk-your-key-here",
    "RESEND_API_KEY=",
    "RESEND_API_KEY=your_key_here",
  ])("is not seen in %j", (line) => {
    expect(firesByName(line)).toBe(false);
  });

  it("does not read the next line as the value of an empty assignment", () => {
    expect(firesByName("RESEND_API_KEY=\nThen restart the dev server")).toBe(false);
  });

  it("names the line and the variable, never the value", () => {
    const [finding] = scanContent("first=ok\nsecond=ok\nRESEND_API_KEY=0123456789abcdef0123456789");

    expect(finding).toStrictEqual({ name: "secret-named assignment (RESEND_API_KEY)", line: 3 });
  });
});

describe("a password written in code", () => {
  it.each([
    'connect(url, { username: "bridge", password: "9f8e7d6c5b4a" });',
    "const password = '9f8e7d6c5b4a';",
    '{ "password": "9f8e7d6c5b4a" }',
  ])("is found in %j", (line) => {
    expect(namesOf(line)).toStrictEqual(["password written in code"]);
  });

  it.each([
    "connect(url, { username, password: settings.password });",
    'const field = { name: "password", type: "password" };',
    'connect(url, { password: "changeme" });',
  ])("is not seen in %j", (line) => {
    expect(namesOf(line)).toStrictEqual([]);
  });
});

describe("a template file", () => {
  it.each([
    ".env.example",
    "apps/dashboard/.env.local.example",
    "config.json.example",
    ".env.sample",
  ])("counts %j as one", (file) => {
    expect(isTemplateFile(file)).toBe(true);
  });

  it.each([
    ".env",
    "apps/dashboard/.env",
    ".env.local",
    ".env.production",
    "apps/dashboard/.env.development.local",
    "packages/protocol/seed.json",
  ])("does not count %j, which holds the values of a real environment", (file) => {
    expect(isTemplateFile(file)).toBe(false);
  });

  it("may name a secret with a made-up value, and still may not hold a shaped one", () => {
    const template = `RESEND_API_KEY=get-your-key-from-resend\nMQTT_PASSWORD=${A_GITHUB_TOKEN}`;

    expect(namesOf(template, { isTemplate: true })).toStrictEqual(["GitHub token"]);
  });
});

describe("a secret known by its shape", () => {
  it("is found below a stand-in of the same shape", () => {
    const content = `EXAMPLE=mqtts://user:password@broker.example\nLIVE=${A_BROKER_URL}`;

    expect(scanContent(content)).toStrictEqual([{ name: "broker URL with credentials", line: 2 }]);
  });

  it("is reported once for every place it stands in", () => {
    const content = `first ${A_GITHUB_TOKEN}\nsecond ${A_GITHUB_TOKEN}`;

    expect(scanContent(content).map((finding) => finding.line)).toStrictEqual([1, 2]);
  });

  it.each([
    ["Slack token", A_SLACK_TOKEN],
    ["Vercel deploy hook", A_DEPLOY_HOOK],
    ["GitHub token", A_GITHUB_TOKEN],
    ["broker URL with credentials", A_BROKER_URL],
    ["broker URL with credentials", A_BROKER_URL.replace("mqtts", "wss")],
    ["Private key block", ["-----BEGIN", "PRIVATE KEY-----"].join(" ")],
  ])("knows a %s", (name, sample) => {
    expect(namesOf(`value: ${sample}`, { isTemplate: true })).toStrictEqual([name]);
  });

  it.each(["https://deploy-hook.invalid/stand-in", "http://127.0.0.1:4321/a-stand-in"])(
    "passes the stand-in address %j",
    (address) => {
      expect(scanContent(`WEB_DEPLOY_HOOK_URL=${address}`)).toStrictEqual([]);
    },
  );
});

describe("the scan of what is staged", () => {
  it("passes when nothing staged holds a secret", () => {
    expect(
      theRunOf(false, { staged: { "apps/dashboard/src/a.ts": "export const rate = 30;" } }),
    ).toStrictEqual({ code: PASSED, said: "" });
  });

  it("passes when nothing is staged at all", () => {
    expect(theRunOf(false, {}).code).toBe(PASSED);
  });

  it("refuses a staged secret and says where it is without printing it", () => {
    const { code, said } = theRunOf(false, {
      staged: { ".env.production": `MQTT_PASSWORD=${A_GITHUB_TOKEN}` },
    });

    expect(code).toBe(REFUSED);
    expect(said).toContain(".env.production:1: GitHub token");
    expect(said).not.toContain(A_GITHUB_TOKEN);
  });

  it.each([".env", ".env.local", ".env.production", "apps/dashboard/.env.development.local"])(
    "refuses a secret that has a name and no shape when it is staged in %s",
    (file) => {
      const { code, said } = theRunOf(false, {
        staged: { [file]: `EMQX_APP_SECRET=${A_SECRET_WITHOUT_A_SHAPE}` },
      });

      expect(code).toBe(REFUSED);
      expect(said).toContain(`${file}:1: secret-named assignment (EMQX_APP_SECRET)`);
      expect(said).not.toContain(A_SECRET_WITHOUT_A_SHAPE);
    },
  );

  it("lets the same line through in a template, where the value is an example", () => {
    const { code } = theRunOf(false, {
      staged: { ".env.example": `EMQX_APP_SECRET=${A_SECRET_WITHOUT_A_SHAPE}` },
    });

    expect(code).toBe(PASSED);
  });

  it("reads what is staged, not what tracked files hold", () => {
    const { code } = theRunOf(false, {
      staged: { "a.ts": "export const rate = 30;" },
      tracked: { "a.ts": A_GITHUB_TOKEN },
    });

    expect(code).toBe(PASSED);
  });

  it("refuses when a staged file cannot be read, since nothing vouches for it", () => {
    const { code, said } = theRunOf(false, {
      staged: { "blob.bin": "" },
      unreadable: ["blob.bin"],
    });

    expect(code).toBe(REFUSED);
    expect(said).toContain("blob.bin");
  });

  it.each([
    "scripts/check-secrets.test.mjs",
    "node_modules/pkg/key.pem",
    "apps/dashboard/dist/x.js",
  ])("leaves %j out, which holds the shapes or is not ours", (file) => {
    expect(theRunOf(false, { staged: { [file]: A_GITHUB_TOKEN } }).code).toBe(PASSED);
  });
});

describe("the scan of every tracked file", () => {
  it("passes a clean tree", () => {
    expect(theRunOf(true, { tracked: { "README.md": "# Telemetry" } }).code).toBe(PASSED);
  });

  it("refuses a tracked secret", () => {
    const { code, said } = theRunOf(true, {
      tracked: {
        "README.md": "# Telemetry",
        "docs/setup.md": `second line\n${A_SLACK_TOKEN}`,
      },
    });

    expect(code).toBe(REFUSED);
    expect(said).toContain("docs/setup.md:2: Slack token");
  });

  it("passes over a tracked file that is gone from the disk", () => {
    expect(theRunOf(true, { tracked: { "README.md": "# Telemetry", "gone.md": null } }).code).toBe(
      PASSED,
    );
  });

  it("refuses when git lists nothing, since a scan of nothing proves nothing", () => {
    const { code, said } = theRunOf(true, {});

    expect(code).toBe(REFUSED);
    expect(said).toContain("git lists no tracked file");
  });
});

describe("the scanner against a real repository", () => {
  const made = [];

  const aRepositoryWith = (files) => {
    const repository = aRepositoryOnDisk(files);

    made.push(repository);

    return repository;
  };

  afterEach(() => {
    for (const repository of made.splice(0)) {
      repository.remove();
    }
  });

  it("lists what is staged and what is tracked, and nothing untracked", () => {
    const repository = aRepositoryWith({
      "a.ts": "one",
      "docs/b c.md": "two",
      "loose.ts": "three",
    });

    repository.git("add", "a.ts", "docs/b c.md");

    expect(repositoryAt(repository.root).staged().toSorted()).toStrictEqual([
      "a.ts",
      "docs/b c.md",
    ]);
    expect(repositoryAt(repository.root).tracked().toSorted()).toStrictEqual([
      "a.ts",
      "docs/b c.md",
    ]);
  });

  it("reads the staged content, which is what a commit takes, not the file as it now stands", () => {
    const repository = aRepositoryWith({
      ".env.production": `MQTT_PASSWORD=${A_GITHUB_TOKEN}`,
    });

    repository.git("add", ".env.production");
    repository.write(".env.production", "MQTT_PASSWORD=");

    expect(repositoryAt(repository.root).contentStaged(".env.production")).toContain(
      A_GITHUB_TOKEN,
    );
    expect(repositoryAt(repository.root).contentOnDisk(".env.production")).toBe("MQTT_PASSWORD=");
  });

  it("answers nothing for a tracked file that is gone from the disk, or is a directory", () => {
    const repository = aRepositoryWith({ "docs/a.md": "one" });

    expect(repositoryAt(repository.root).contentOnDisk("gone.md")).toBeNull();
    expect(repositoryAt(repository.root).contentOnDisk("docs")).toBeNull();
  });

  it("refuses to vouch for a file larger than it reads", () => {
    const repository = aRepositoryWith({ "big.txt": "0123456789" });
    const largestFileRead = 4;

    repository.git("add", "big.txt");

    expect(() =>
      repositoryAt(repository.root, { largestFileRead }).contentOnDisk("big.txt"),
    ).toThrow(RangeError);
    expect(() =>
      repositoryAt(repository.root, { largestFileRead }).contentStaged("big.txt"),
    ).toThrow();
  });

  it("stops a commit that stages a secret, even after the file on disk is cleaned", () => {
    const repository = aRepositoryWith({
      ".env.production": `MQTT_PASSWORD=${A_GITHUB_TOKEN}`,
    });

    repository.git("add", ".env.production");
    repository.write(".env.production", "MQTT_PASSWORD=");

    const { code, said } = theScript(THE_SCANNER, { cwd: repository.root });

    expect(code).toBe(REFUSED);
    expect(said).toContain(".env.production:1: GitHub token");
    expect(said).not.toContain(A_GITHUB_TOKEN);
  });

  it("lets a clean commit through", () => {
    const repository = aRepositoryWith({ "a.ts": "export const rate = 30;" });

    repository.git("add", "a.ts");

    expect(theScript(THE_SCANNER, { cwd: repository.root })).toStrictEqual({
      code: PASSED,
      said: "",
    });
  });

  it("finds a tracked secret when asked for every file, and refuses an empty tree", () => {
    const repository = aRepositoryWith({ "setup.md": `the secret is ${A_SLACK_TOKEN}` });
    const empty = theScript(THE_SCANNER, { cwd: repository.root, args: ["--all"] });

    repository.git("add", "setup.md");

    const tracked = theScript(THE_SCANNER, { cwd: repository.root, args: ["--all"] });

    expect(empty.code).toBe(REFUSED);
    expect(empty.said).toContain("git lists no tracked file");
    expect(tracked.code).toBe(REFUSED);
    expect(tracked.said).toContain("setup.md:1: Slack token");
  });
});
