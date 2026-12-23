import eslintReact from "@eslint-react/eslint-plugin";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

import {
  ignored,
  rules as baseRules,
  THE_FILES_LINTED_WITHOUT_TYPES,
  withoutTypes,
} from "./base.js";

const THE_HOOKS_PRESET = reactHooks.configs.flat["recommended-latest"];

const EVERY_SOURCE = ["**/*.{ts,tsx,js,jsx,mjs,cjs}"];

const twinOf = (hooksRule) => `@eslint-react/${hooksRule.replace(/^react-hooks\//, "")}`;

const theTwinsTheHooksPluginAlreadyHolds = Object.fromEntries(
  Object.keys(THE_HOOKS_PRESET.rules)
    .map(twinOf)
    .filter((twin) => Object.hasOwn(eslintReact.rules, twin.replace(/^@eslint-react\//, "")))
    .map((twin) => [twin, "off"]),
);

export const config = [
  ...baseRules,
  { ...eslintReact.configs["strict-type-checked"], files: EVERY_SOURCE },
  { ...THE_HOOKS_PRESET, files: EVERY_SOURCE },
  {
    files: EVERY_SOURCE,
    languageOptions: { globals: globals.browser },
    rules: theTwinsTheHooksPluginAlreadyHolds,
  },
  ...withoutTypes,
  {
    ...eslintReact.configs["disable-type-checked"],
    files: THE_FILES_LINTED_WITHOUT_TYPES,
  },
  ignored,
];
