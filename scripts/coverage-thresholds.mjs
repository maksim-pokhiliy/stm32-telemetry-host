const THE_CORE_BAR = Object.freeze({ lines: 90, branches: 85 });

const THE_INTERFACE_BAR = Object.freeze({ lines: 85, branches: 80 });

const THE_INTERFACE = "apps/dashboard";

export function theCoverageThresholdsOf(members, hasSources) {
  return Object.fromEntries(
    members
      .filter(({ directory }) => hasSources(directory))
      .map(({ directory }) => [
        `${directory}/src/**`,
        directory === THE_INTERFACE ? THE_INTERFACE_BAR : THE_CORE_BAR,
      ]),
  );
}
