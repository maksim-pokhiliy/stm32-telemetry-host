import { noComments } from "./rules/no-comments.js";

export const plugin = {
  meta: { name: "@telemetry/eslint-config" },
  rules: {
    "no-comments": noComments,
  },
};
