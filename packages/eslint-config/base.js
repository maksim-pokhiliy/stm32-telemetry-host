import js from "@eslint/js";
import vitestPlugin from "@vitest/eslint-plugin";
import eslintConfigPrettier from "eslint-config-prettier";
import { importX } from "eslint-plugin-import-x";
import turboPlugin from "eslint-plugin-turbo";
import globals from "globals";
import tseslint from "typescript-eslint";

import { plugin as telemetryPlugin } from "./plugin.js";

const A_TYPED_TEST = ["**/*.test.ts", "**/*.test.tsx"];

const EVERY_TEST = [...A_TYPED_TEST, "**/*.test.js", "**/*.test.mjs"];

const THE_FILE_LENGTH_CEILING = 300;

const THE_NESTING_CEILING = 3;

export const THE_FILES_LINTED_WITHOUT_TYPES = ["**/*.{js,jsx,mjs,cjs}", "**/*.config.{ts,mts,cts}"];

export const rules = [
  js.configs.recommended,
  eslintConfigPrettier,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    linterOptions: {
      noInlineConfig: true,
      reportUnusedDisableDirectives: "error",
    },
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
    plugins: {
      "import-x": importX,
      telemetry: telemetryPlugin,
      turbo: turboPlugin,
    },
    settings: {
      "import-x/resolver": {
        typescript: {
          noWarnOnMultipleProjects: true,
          project: ["apps/*/tsconfig.json", "packages/*/tsconfig.json"],
        },
        node: true,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      curly: ["error", "all"],
      "import-x/extensions": ["error", "always", { ignorePackages: true, checkTypeImports: true }],
      "import-x/no-dynamic-require": ["error", { esmodule: true }],
      "import-x/order": [
        "error",
        {
          groups: ["builtin", "external", "internal", "parent", "sibling", "index"],
          pathGroups: [
            { pattern: "react", group: "external", position: "before" },
            { pattern: "@telemetry/**", group: "internal", position: "before" },
          ],
          pathGroupsExcludedImportTypes: ["react"],
          "newlines-between": "always",
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ],
      "max-depth": ["error", THE_NESTING_CEILING],
      "max-lines": [
        "error",
        { max: THE_FILE_LENGTH_CEILING, skipBlankLines: true, skipComments: true },
      ],
      "no-console": "error",
      "no-eval": ["error", { allowIndirect: false }],
      "no-new-func": "error",
      "padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "*", next: "return" },
        { blankLine: "always", prev: ["const", "let", "var"], next: "*" },
        { blankLine: "any", prev: ["const", "let", "var"], next: ["const", "let", "var"] },
        { blankLine: "always", prev: "import", next: "*" },
        { blankLine: "any", prev: "import", next: "import" },
        { blankLine: "always", prev: "*", next: "if" },
        { blankLine: "always", prev: "if", next: "*" },
      ],
      "telemetry/no-comments": "error",
      "turbo/no-undeclared-env-vars": "error",
    },
  },
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    rules: {
      "import-x/extensions": [
        "error",
        "always",
        { ignorePackages: true, checkTypeImports: true, pattern: { js: "never" } },
      ],
    },
  },
  {
    files: EVERY_TEST,
    ...vitestPlugin.configs.recommended,
  },
  {
    files: EVERY_TEST,
    rules: { "max-lines": "off" },
  },
  {
    files: A_TYPED_TEST,
    rules: { "telemetry/no-comments": ["error", { allowTypeExpectations: true }] },
  },
];

export const withoutTypes = [
  {
    files: THE_FILES_LINTED_WITHOUT_TYPES,
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      parserOptions: {
        ...tseslint.configs.disableTypeChecked.languageOptions.parserOptions,
        ecmaFeatures: { jsx: true },
      },
    },
  },
  {
    files: ["**/*.cjs"],
    languageOptions: { sourceType: "commonjs", globals: globals.commonjs },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
];

export const ignored = {
  ignores: [
    "dist/**",
    "node_modules/**",
    ".turbo/**",
    ".vercel/**",
    "coverage/**",
    "dumps/**",
    "initiatives/**",
    "**/.feature-dev/**",
    "**/.fix-adhoc/**",
    "**/.audit/**",
    "**/.audit-smells/**",
    "**/.upgrade/**",
    "**/.claude/**",
  ],
};

export const config = [...rules, ...withoutTypes, ignored];
