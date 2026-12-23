const THE_SHAPES_OF_A_SECRET = [
  {
    name: "OpenAI or Anthropic API key",
    regex: /\b(?:sk-(?:proj-)?[A-Za-z0-9_-]{20,}|sk-ant-[A-Za-z0-9_-]{20,})/g,
  },
  { name: "GitHub token", regex: /\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}/g },
  { name: "AWS access key id", regex: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g },
  {
    name: "JWT-shaped token",
    regex: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  },
  { name: "Private key block", regex: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/g },
  { name: "Slack token", regex: /\bxox[abprs]-[A-Za-z0-9-]{10,}/g },
  {
    name: "Vercel deploy hook",
    regex: /api\.vercel\.com\/v1\/integrations\/deploy\/prj_[A-Za-z0-9]+\/[A-Za-z0-9]+/g,
  },
  { name: "Basic authorization header", regex: /\bBasic [A-Za-z0-9+/]{16,}={0,2}/g },
];

const A_VALUE_IN_A_COMMAND = String.raw`["']?(?<value><[^>\n]*>|\$\{[^}\n]*\}|[^\s"']+)`;

const THE_PLACES_OF_A_PASSWORD = [
  {
    name: "URL with credentials",
    regex:
      /\b(?:mqtts?|wss?|https?|ssl|tcp):\/\/[^\s:/@"'`]*:(?<value>\$\{[^}\n]*\}|[^\s/@"'`]+)@/g,
  },
  {
    name: "password on a command line",
    regex: new RegExp(
      String.raw`\b(?:mosquitto_\w+|mqttx?)\b[^\n]*?\s(?:-P|--pw|--password)[ =]${A_VALUE_IN_A_COMMAND}`,
      "g",
    ),
  },
  {
    name: "password on a command line",
    regex: new RegExp(
      String.raw`\bcurl\b[^\n]*?\s(?:-u|--user)[ =]?["']?[^\s:"']+:${A_VALUE_IN_A_COMMAND}`,
      "g",
    ),
  },
];

const A_QUOTED_VALUE = String.raw`"(?<double>[^"\n]*)"|'(?<single>[^'\n]*)'|\x60(?<template>[^\x60\n]*)\x60`;

const A_NAME = String.raw`(?<![\w$-])(?<name>[A-Za-z_][\w-]*)["'\x60]?\]?`;

const A_NAME_GIVEN_A_LITERAL = new RegExp(
  String.raw`${A_NAME}(?:\??\s*:\s*[\w<>[\]|. ]+=|\s*(?:=|:|\?\?=|\|\|=))\s*(?:[\w$.?![\]()"'\x60]+\s+(?:\?\?|\|\|)\s*)*(?:${A_QUOTED_VALUE})`,
  "g",
);

const A_QUOTED_NAME_BEFORE_A_LITERAL = new RegExp(
  String.raw`["'\x60](?<name>[A-Z][A-Z0-9_]*)["'\x60]\s*,\s*(?:${A_QUOTED_VALUE})`,
  "g",
);

const A_BARE_VALUE = String.raw`(?<bare><[^>\n]*>|\$\{\{?[^}\n]*\}\}?|[^\s"'\x60#][^\s"'\x60]*)`;

const A_NAME_GIVEN_A_BARE_VALUE = new RegExp(
  String.raw`${A_NAME}[ \t]*=[ \t]*${A_BARE_VALUE}`,
  "g",
);

const A_KEY_GIVEN_A_BARE_VALUE = new RegExp(String.raw`${A_NAME}:[ \t]+${A_BARE_VALUE}`, "g");

const A_CODE_FILE = /\.[cm]?[jt]sx?$/i;

const A_YAML_FILE = /\.ya?ml$/i;

const A_TEMPLATE_FILE = /\.(?:example|sample|template|dist|tpl)$/i;

const A_NAME_MEANT_TO_BE_PUBLIC = /^VITE_/;

const THE_WORDS_THAT_NAME_A_SECRET = new Set([
  "pass",
  "passphrase",
  "passwd",
  "password",
  "pwd",
  "secret",
]);

const THE_PAIRS_THAT_NAME_A_SECRET = new Set([
  "access key",
  "access token",
  "api key",
  "api token",
  "auth token",
  "encryption key",
  "private key",
  "refresh token",
  "secret key",
  "signing key",
]);

const A_VALUE_FILLED_IN_LATER = /^(?:<[^>]*>|\$\{.*\}|\$\(.*|\$[A-Za-z_]\w*|%[A-Za-z0-9_]+%)$/;

const THE_NAME_OF_A_VARIABLE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/;

const A_REPEATED_FILLER = /^(?:x{3,}|\.{3,}|…|\*{3,}|-{3,}|_{3,}|0+)$/i;

const A_PLACEHOLDER_WORD =
  /^(?:change[-_]?me|change[-_]?this|placeholder|example|sample|dummy|fake|todo|tbd|fixme|redacted|secret|pass|password|passwd|token|string|required|optional|true|false|none|null|undefined|your[-_]?(?:key|api|token|secret|value|password)(?:[-_]?here)?)$/i;

const A_PHRASE = /^[A-Za-z]{1,10}(?:[-_][A-Za-z]{1,10}){2,}$/;

const A_WORD_THAT_INSTRUCTS =
  /(?:^|[-_])(?:your|me|replace|generate|example|here|placeholder|insert)(?:[-_]|$)/i;

const THE_SHORTEST_PASSWORD = 4;

export const isTemplateFile = (file) => A_TEMPLATE_FILE.test(file);

export const isPlaceholderValue = (value) =>
  value.length < THE_SHORTEST_PASSWORD ||
  /\s/.test(value) ||
  A_VALUE_FILLED_IN_LATER.test(value) ||
  THE_NAME_OF_A_VARIABLE.test(value) ||
  A_REPEATED_FILLER.test(value) ||
  A_PLACEHOLDER_WORD.test(value) ||
  (A_PHRASE.test(value) && A_WORD_THAT_INSTRUCTS.test(value));

export const isSecretName = (name) => {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .split(/[\s_-]+/)
    .filter(Boolean);

  return (
    THE_WORDS_THAT_NAME_A_SECRET.has(words.at(-1)) ||
    THE_PAIRS_THAT_NAME_A_SECRET.has(words.slice(-2).join(" "))
  );
};

const lineOf = (content, index) => content.slice(0, index).split("\n").length;

const shapedSecrets = (content) => [
  ...THE_SHAPES_OF_A_SECRET.flatMap(({ name, regex }) =>
    [...content.matchAll(regex)].map(({ index }) => ({ name, index })),
  ),
  ...THE_PLACES_OF_A_PASSWORD.flatMap(({ name, regex }) =>
    [...content.matchAll(regex)]
      .filter(({ groups }) => !isPlaceholderValue(groups.value))
      .map(({ index }) => ({ name, index })),
  ),
];

const thePatternsFor = (file) => [
  A_NAME_GIVEN_A_LITERAL,
  A_QUOTED_NAME_BEFORE_A_LITERAL,
  ...(A_CODE_FILE.test(file) ? [] : [A_NAME_GIVEN_A_BARE_VALUE]),
  ...(A_YAML_FILE.test(file) ? [A_KEY_GIVEN_A_BARE_VALUE] : []),
];

const valueOf = ({ double, single, template, bare }) => double ?? single ?? template ?? bare;

const namedSecrets = (content, file) =>
  thePatternsFor(file).flatMap((pattern) =>
    [...content.matchAll(pattern)]
      .filter(
        ({ groups }) =>
          isSecretName(groups.name) &&
          !A_NAME_MEANT_TO_BE_PUBLIC.test(groups.name) &&
          !isPlaceholderValue(valueOf(groups)),
      )
      .map(({ groups, index }) => ({ name: `value given to ${groups.name}`, index })),
  );

export const scanContent = (content, file = "") =>
  [...shapedSecrets(content), ...(isTemplateFile(file) ? [] : namedSecrets(content, file))]
    .toSorted((one, other) => one.index - other.index)
    .map(({ name, index }) => ({ name, line: lineOf(content, index) }));
