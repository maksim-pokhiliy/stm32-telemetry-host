import path from "node:path";

import ts from "typescript";

export const THE_PACKAGE = path.resolve(import.meta.dirname, "../..");

const THE_PLANTED_SOURCE = path.join(THE_PACKAGE, "src/planted.ts");

export const theProgramOfTheSources = (): ts.ParsedCommandLine => {
  const configPath = path.join(THE_PACKAGE, "tsconfig.json");
  const { config, error } = ts.readConfigFile(configPath, (file) => ts.sys.readFile(file)) as {
    readonly config?: unknown;
    readonly error?: ts.Diagnostic;
  };

  if (error) {
    throw new Error(ts.flattenDiagnosticMessageText(error.messageText, "\n"));
  }

  return ts.parseJsonConfigFileContent(config, ts.sys, THE_PACKAGE, {}, configPath);
};

export const theComplaintsAbout = (source: string): readonly string[] => {
  const { options } = theProgramOfTheSources();
  const host = ts.createCompilerHost(options);
  const parsed = host.getSourceFile.bind(host);

  host.getSourceFile = (file, language, ...rest) =>
    file === THE_PLANTED_SOURCE
      ? ts.createSourceFile(file, source, language)
      : parsed(file, language, ...rest);

  const program = ts.createProgram({ rootNames: [THE_PLANTED_SOURCE], options, host });

  return ts
    .getPreEmitDiagnostics(program)
    .map(({ messageText }) => ts.flattenDiagnosticMessageText(messageText, "\n"));
};
