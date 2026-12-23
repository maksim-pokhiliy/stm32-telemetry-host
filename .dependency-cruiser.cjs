const A_TEST_FILE = "\\.(test|spec)\\.[cm]?[jt]sx?$";

const A_LINT_CONFIG = "^(apps|packages)/[^/]+/eslint\\.config\\.mjs$";

module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment:
        "A cycle between modules usually marks a missing abstraction, and it breaks tree-shaking. Break the cycle; this rule is never silenced.",
      from: {},
      to: { circular: true },
    },
    {
      name: "packages-do-not-import-apps",
      severity: "error",
      comment:
        "The direction is always application to package. Code that both applications need lives in packages/.",
      from: { path: "^packages/" },
      to: { path: "^apps/" },
    },
    {
      name: "members-stay-in-the-workspace",
      severity: "error",
      comment:
        "An application or a package reads its own files, the packages and installed modules, never a script or another application.",
      from: { path: "^((?:apps|packages)/[^/]+)/" },
      to: {
        couldNotResolve: false,
        dependencyTypesNot: ["core"],
        pathNot: ["^$1/", "^packages/", "(^|/)node_modules/"],
      },
    },
    {
      name: "applications-import-packages-by-name",
      severity: "error",
      comment:
        "An application imports a package by its name, so it reads what the package exports and never a path into its files.",
      from: { path: "^apps/" },
      to: { path: "^packages/", dependencyTypes: ["local"] },
    },
    {
      name: "only-lint-configs-read-the-lint-presets",
      severity: "error",
      from: { path: "^(apps|packages)/", pathNot: [A_LINT_CONFIG, "^packages/eslint-config/"] },
      to: { path: "^packages/eslint-config/" },
    },
    {
      name: "dependencies-are-declared",
      severity: "error",
      comment:
        "A module takes only what its own package.json lists, so a dependency of the root never reaches a member by accident.",
      from: {},
      to: { dependencyTypes: ["npm-no-pkg", "npm-unknown"] },
    },
    {
      name: "tests-are-not-imported",
      severity: "error",
      from: {},
      to: { path: A_TEST_FILE },
    },
  ],
  options: {
    doNotFollow: { path: ["(^|/)node_modules/", "^(apps|packages)/[^/]+/(dist|\\.turbo)/"] },
    enhancedResolveOptions: {
      conditionNames: ["import", "require", "default", "types"],
      exportsFields: ["exports"],
      mainFields: ["main", "types"],
    },
    exclude: { path: "^(apps|packages)/[^/]+/(dist|\\.turbo)/" },
    tsPreCompilationDeps: true,
  },
};
