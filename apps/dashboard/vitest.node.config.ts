import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "dashboard-node",
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
