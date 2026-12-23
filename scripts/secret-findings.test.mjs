import { describe, expect, it } from "vitest";

import {
  isPlaceholderValue,
  isSecretName,
  isTemplateFile,
  scanContent,
} from "./secret-findings.mjs";

const A_PASSWORD = "kX9vQ2mT7bLw4RzN";

const namesOf = (content, file) => scanContent(content, file).map(({ name }) => name);

describe("a password in code", () => {
  it.each([
    `connect(url, { username: "bridge", password: "${A_PASSWORD}" });`,
    `const password = '${A_PASSWORD}';`,
    `const password: string = "${A_PASSWORD}";`,
    `const settings = { password: \`${A_PASSWORD}\` };`,
    `const settings = { password: process.env.MQTT_PASSWORD ?? "${A_PASSWORD}" };`,
    `const password = process.env["MQTT_PASSWORD"] || "${A_PASSWORD}";`,
    `const settings = {\n  password:\n    process.env.MQTT_PASSWORD ?? "${A_PASSWORD}",\n};`,
    `export const MQTT_PASSWORD = "${A_PASSWORD}";`,
    `const brokerPassword = "${A_PASSWORD}";`,
    `const appSecret = "${A_PASSWORD}";`,
    `process.env.MQTT_PASSWORD = "${A_PASSWORD}";`,
    `process.env["MQTT_PASSWORD"] = "${A_PASSWORD}";`,
    `this.password ??= "${A_PASSWORD}";`,
    `vi.stubEnv("MQTT_PASSWORD", "${A_PASSWORD}");`,
  ])("is found in %j", (code) => {
    expect(namesOf(code, "src/connect.ts")).toHaveLength(1);
  });

  it.each([
    "connect(url, { username, password: settings.password });",
    "const url = `mqtts://${username}:${password}@${host}:8883`;",
    'const password = readSetting("MQTT_PASSWORD");',
    'const settings = { password: settings.password, url: "mqtts://broker.example" };',
    'const field = { name: "password", type: "password" };',
    'const schema = { password: z.string().min(1, "Required") };',
    'const THE_SETTINGS = ["MQTT_PASSWORD", "MQTT_URL"];',
    'connect(url, { password: "changeme" });',
    'const compass = "north-west";',
  ])("is not seen in %j", (code) => {
    expect(namesOf(code, "src/connect.ts")).toStrictEqual([]);
  });
});

describe("a password in a file of settings", () => {
  it.each([
    [".env", `MQTT_PASSWORD=${A_PASSWORD}`],
    [".env", `export MQTT_PASSWORD="${A_PASSWORD}"`],
    [".env", `MQTT_PASSWORD=${A_PASSWORD} # from the console`],
    [".env", `# MQTT_PASSWORD=${A_PASSWORD}`],
    [".env", `mqtt_pass=${A_PASSWORD}`],
    [".env", "MQTT_PASSWORD=correct-horse-battery-staple"],
    [".env", `EMQX_API_KEY=${A_PASSWORD}`],
    ["compose.yaml", `MQTT_PASSWORD: ${A_PASSWORD}`],
    ["compose.yaml", `- MQTT_PASSWORD=${A_PASSWORD}`],
    ["settings.json", `{ "mqttPassword": "${A_PASSWORD}" }`],
  ])("is found in %s: %j", (file, content) => {
    expect(namesOf(content, file)).toHaveLength(1);
  });

  it.each([
    [".env", "MQTT_PASSWORD="],
    [".env", 'MQTT_PASSWORD=\nTITLE="telemetry"'],
    [".env", "MQTT_PASSWORD=<the password of the bridge>"],
    [".env", "MQTT_URL=mqtts://bridge:$MQTT_PASSWORD@broker.example:8883"],
    [".env", `VITE_MQTT_PASSWORD=${A_PASSWORD}`],
    [".env", "SORT_KEY=created_at"],
    [".env.example", `MQTT_PASSWORD=${A_PASSWORD}`],
    ["ci.yml", "MQTT_PASSWORD: ${{ secrets.MQTT_PASSWORD }}"],
    ["turbo.json", '{ "passThroughEnv": ["MQTT_PASSWORD", "MQTT_URL"] }'],
  ])("is not seen in %s: %j", (file, content) => {
    expect(namesOf(content, file)).toStrictEqual([]);
  });
});

describe("a password in a command or an address", () => {
  it.each([
    `MQTT_PASSWORD=${A_PASSWORD} pnpm --filter bridge start`,
    `mosquitto_sub -u bridge -P ${A_PASSWORD} -t telemetry`,
    `curl -u appid:${A_PASSWORD} https://broker.example`,
    `mqtts://bridge:${A_PASSWORD}@broker.example:8883`,
    `wss://bridge:${A_PASSWORD}@broker.example:8084/mqtt`,
    `https://appid:${A_PASSWORD}@broker.example:8443/api/v5`,
  ])("is found in %j", (line) => {
    expect(namesOf(line, "docs/run.md")).toHaveLength(1);
  });

  it.each([
    "MQTT_PASSWORD=... pnpm --filter bridge start",
    "MQTT_PASSWORD=$(pass show emqx) pnpm --filter bridge start",
    "mosquitto_sub -u bridge -P <password> -t telemetry",
    "mqtts://<user>:<password>@broker.example:8883",
    "The password: ask the author",
  ])("is not seen in %j", (line) => {
    expect(namesOf(line, "docs/run.md")).toStrictEqual([]);
  });

  it("is found in a template file too, when an address or a shape carries it", () => {
    const address = `MQTT_URL=mqtts://bridge:${A_PASSWORD}@broker.example`;

    expect(namesOf(address, ".env.example")).toStrictEqual(["URL with credentials"]);
  });
});

describe("a secret known by its shape", () => {
  it.each([
    ["GitHub token", ["ghp", "Ab12Cd34Ef56Gh78Ij90Kl12Mn34Op56"].join("_")],
    ["Slack token", ["xoxb", "123456789012", "Ab12Cd34Ef56"].join("-")],
    ["AWS access key id", ["AKIA", "ABCDEFGH12345678"].join("")],
    ["OpenAI or Anthropic API key", ["sk", "ant", "Ab12Cd34Ef56Gh78Ij90"].join("-")],
    ["JWT-shaped token", ["eyJhbGciOiJIUzI1", "eyJzdWIiOiIxMjM0", "dozjgNryP4J3jVmN"].join(".")],
    ["Private key block", ["-----BEGIN", "PRIVATE KEY-----"].join(" ")],
    ["Private key block", ["-----BEGIN", "ENCRYPTED", "PRIVATE KEY-----"].join(" ")],
    ["Vercel deploy hook", "api.vercel.com/v1/integrations/deploy/prj_Ab12Cd34/Zx9Yw8Vu7T"],
    ["Basic authorization header", ["Basic", "YXBwaWQ6a1g5dlEybVQ3Ykx3"].join(" ")],
  ])("is a %s", (name, sample) => {
    expect(namesOf(`value: ${sample}`, "notes.md")).toStrictEqual([name]);
  });

  it("is reported for every place it stands in, by line and never by value", () => {
    const findings = scanContent(`one\nMQTT_PASSWORD=${A_PASSWORD}\n\nPASSWORD=${A_PASSWORD}`, "a");

    expect(findings).toStrictEqual([
      { name: "value given to MQTT_PASSWORD", line: 2 },
      { name: "value given to PASSWORD", line: 4 },
    ]);
  });
});

describe("the words the scan stands on", () => {
  it.each(["password", "mqttPassword", "MQTT_PASS", "appSecret", "EMQX_API_KEY", "HTTPPassword"])(
    "takes %s for the name of a secret",
    (name) => {
      expect(isSecretName(name)).toBe(true);
    },
  );

  it.each(["compass", "passwordField", "SORT_KEY", "key", "token", "secretary"])(
    "does not take %s for one",
    (name) => {
      expect(isSecretName(name)).toBe(false);
    },
  );

  it.each([
    "<password>",
    "${PASSWORD}",
    "$PASSWORD",
    "%PASSWORD%",
    "xxxxxxxx",
    "changeme",
    "password",
    "your_key_here",
    "generate-a-long-random-string",
    "replace-with-real-key",
    "MQTT_PASSWORD",
  ])("takes %j for a placeholder", (value) => {
    expect(isPlaceholderValue(value)).toBe(true);
  });

  it.each([A_PASSWORD, "hunter2", "red-lamp-sofa", "your-telemetry-9f8e7d6c", "none-9f8e7d6c5b"])(
    "does not take %j for a placeholder",
    (value) => {
      expect(isPlaceholderValue(value)).toBe(false);
    },
  );

  it.each([
    [".env.example", true],
    ["settings.json.sample", true],
    [".env", false],
    [".env.production", false],
  ])("asks whether %s is a template and answers %s", (file, expected) => {
    expect(isTemplateFile(file)).toBe(expected);
  });
});
