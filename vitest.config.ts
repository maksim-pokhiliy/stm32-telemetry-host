import { existsSync } from "node:fs";
import { join } from "node:path";

import { defineConfig } from "vitest/config";

import { theCoverageThresholdsOf } from "./scripts/coverage-thresholds.mjs";
import { theMembersOf } from "./scripts/members.mjs";

const THE_REPOSITORY = import.meta.dirname;

export default defineConfig({
  test: {
    projects: [
      "apps/*/vitest.config.ts",
      "packages/*/vitest.config.ts",
      "scripts/vitest.config.ts",
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "text-summary"],
      reportsDirectory: "./coverage",
      include: ["apps/*/src/**/*.{ts,tsx}", "packages/*/src/**/*.{ts,tsx}"],
      exclude: ["**/*.test.{ts,tsx}", "**/*.d.ts", "apps/*/src/main.{ts,tsx}"],
      thresholds: theCoverageThresholdsOf(theMembersOf(THE_REPOSITORY), (directory) =>
        existsSync(join(THE_REPOSITORY, directory, "src")),
      ),
    },
  },
});
