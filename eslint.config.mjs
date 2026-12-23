import { config } from "@telemetry/eslint-config/base";

const THE_TREES_THAT_LINT_THEMSELVES = ["apps/**", "packages/**"];

export default [...config, { ignores: THE_TREES_THAT_LINT_THEMSELVES }];
