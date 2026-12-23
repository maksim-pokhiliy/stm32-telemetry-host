import { describe, expect, it } from "vitest";

import config from "../vitest.config.ts";

import { theCoverageThresholdsOf } from "./coverage-thresholds.mjs";

const THE_CORE_BAR = { lines: 90, branches: 85 };

const THE_INTERFACE_BAR = { lines: 85, branches: 80 };

describe("the coverage thresholds", () => {
  it("hold the dashboard to the bar of an interface and the rest to the bar of the core", () => {
    const members = ["apps/bridge", "apps/dashboard", "packages/protocol", "packages/configs"];
    const thresholds = theCoverageThresholdsOf(
      members.map((directory) => ({ directory })),
      (directory) => directory !== "packages/configs",
    );

    expect(thresholds).toStrictEqual({
      "apps/bridge/src/**": THE_CORE_BAR,
      "apps/dashboard/src/**": THE_INTERFACE_BAR,
      "packages/protocol/src/**": THE_CORE_BAR,
    });
  });

  it("are wired into the run of this repository", () => {
    expect(config.test.coverage.thresholds).toMatchObject({
      "apps/bridge/src/**": THE_CORE_BAR,
      "apps/dashboard/src/**": THE_INTERFACE_BAR,
    });
  });
});
