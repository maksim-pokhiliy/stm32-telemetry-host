import { ESLint } from "eslint";

const OFF = 0;

export const configFor = (preset, file, memberDirectory = import.meta.dirname) =>
  new ESLint({
    cwd: memberDirectory,
    overrideConfigFile: true,
    overrideConfig: preset,
  }).calculateConfigForFile(file);

export const severityOf = (config, rule) => config.rules[rule]?.[0] ?? OFF;

export const optionsOf = (config, rule) => config.rules[rule]?.slice(1);
