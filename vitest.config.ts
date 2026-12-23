import { existsSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

import { defineConfig } from "vitest/config";

import { theCoverageThresholdsOf } from "./scripts/coverage-thresholds.mjs";
import { theMembersOf } from "./scripts/members.mjs";

const THE_REPOSITORY = import.meta.dirname;

const THE_WORKERS_A_SHARED_MACHINE_AFFORDS = 2;

export default defineConfig({
  test: {
    ...(process.env.CI ? {} : { maxWorkers: THE_WORKERS_A_SHARED_MACHINE_AFFORDS }),
    projects: [
      "apps/*/vitest.config.ts",
      "apps/*/vitest.node.config.ts",
      "packages/*/vitest.config.ts",
      "scripts/vitest.config.ts",
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "text-summary"],
      reportsDirectory: "./coverage",
      include: ["apps/*/src/**/*.{ts,tsx}", "packages/*/src/**/*.{ts,tsx}"],
      exclude: ["**/*.test.{ts,tsx}", "**/*.d.ts", "apps/*/src/main.{ts,tsx}"],
      thresholds: theCoverageThresholdsOf(theMembersOf(THE_REPOSITORY), (directory: string) =>
        existsSync(join(THE_REPOSITORY, directory, "src")),
      ),
    },
  },
});
