import { describe, expect, it } from "vitest";

import { config as baseConfig } from "./base.js";
import { configFor, optionsOf, severityOf } from "./preset-config.js";
import { config as reactConfig } from "./react.js";

const OFF = 0;

const ERROR = 2;

const THE_RULES_OF_THE_RAIL = [
  "telemetry/no-comments",
  "curly",
  "import-x/order",
  "max-depth",
  "max-lines",
  "no-console",
  "no-eval",
  "turbo/no-undeclared-env-vars",
  "@typescript-eslint/consistent-type-imports",
  "@typescript-eslint/no-explicit-any",
  "@typescript-eslint/no-floating-promises",
  "@typescript-eslint/no-unnecessary-condition",
];

const EVERY_PRESET = [
  ["base", baseConfig, "src/frame.ts"],
  ["react", reactConfig, "src/chart.tsx"],
];

describe.each(EVERY_PRESET)("the %s preset", (_name, preset, file) => {
  it("holds the rules of the rail as errors", async () => {
    const config = await configFor(preset, file);

    expect(
      THE_RULES_OF_THE_RAIL.filter((rule) => severityOf(config, rule) !== ERROR),
    ).toStrictEqual([]);
  });

  it("takes no inline configuration, so a rule cannot be silenced where it fires", async () => {
    const config = await configFor(preset, file);

    expect(config.linterOptions.noInlineConfig).toBe(true);
    expect(optionsOf(config, "telemetry/no-comments")).toStrictEqual([
      { allowTypeExpectations: false },
    ]);
  });

  it("asks for no types in a config file, which no project holds", async () => {
    const config = await configFor(preset, "vitest.config.ts");

    expect(severityOf(config, "@typescript-eslint/no-floating-promises")).toBe(OFF);
    expect(severityOf(config, "curly")).toBe(ERROR);
  });
});

describe("the rules of React", () => {
  it("run each rule of hooks once, from the plugin of the React team", async () => {
    const config = await configFor(reactConfig, "src/chart.tsx");

    expect(severityOf(config, "react-hooks/rules-of-hooks")).toBe(ERROR);
    expect(severityOf(config, "react-hooks/exhaustive-deps")).not.toBe(OFF);
    expect(severityOf(config, "@eslint-react/exhaustive-deps")).toBe(OFF);
  });

  it("stay out of the base preset, which the bridge uses", async () => {
    const config = await configFor(baseConfig, "src/frame.ts");

    expect(
      Object.keys(config.rules).filter((rule) => /^(@eslint-react|react-hooks)\//.test(rule)),
    ).toStrictEqual([]);
  });
});
