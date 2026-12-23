import { noComments } from "./no-comments.js";
import { ruleTester } from "./rule-tester.js";

const WHERE_TYPE_EXPECTATIONS_ARE_ALLOWED = [{ allowTypeExpectations: true }];

ruleTester.run("no-comments", noComments, {
  valid: [
    { name: "code without a comment", code: "const rate = 30;" },
    {
      name: "a string that only looks like a comment",
      code: 'const address = "https://telemetry.example/a//b"; const note = "/* kept */";',
    },
    {
      name: "a type expectation in a file that may hold one",
      code: '// @ts-expect-error a third kind is outside the closed union\nconst kind: Kind = "third";',
      options: WHERE_TYPE_EXPECTATIONS_ARE_ALLOWED,
    },
    {
      name: "a shebang, which marks a file and explains nothing",
      code: "#!/usr/bin/env node\nconst rate = 30;",
    },
    {
      name: "a type expectation whose reason is one character passes this rule: a known escape, which ban-ts-comment of the composed lint holds to ten characters",
      code: '// @ts-expect-error x\nconst kind: Kind = "third";',
      options: WHERE_TYPE_EXPECTATIONS_ARE_ALLOWED,
    },
  ],
  invalid: [
    {
      name: "a line comment",
      code: "// the rate of the stream\nconst rate = 30;",
      errors: [{ messageId: "comment", line: 1 }],
    },
    {
      name: "a block comment",
      code: "const rate = 30; /* in hertz */",
      errors: [{ messageId: "comment", line: 1 }],
    },
    {
      name: "every comment of a file, each on its own line",
      code: "// one\nconst rate = 30;\n// two\nconst hours = 8;",
      errors: [
        { messageId: "comment", line: 1 },
        { messageId: "comment", line: 3 },
      ],
    },
    {
      name: "a type expectation in a file that may not hold one",
      code: '// @ts-expect-error a third kind is outside the closed union\nconst kind: Kind = "third";',
      errors: [{ messageId: "comment", line: 1 }],
    },
    {
      name: "a type expectation with no reason after it, in a file that may hold one",
      code: '// @ts-expect-error\nconst kind: Kind = "third";',
      options: WHERE_TYPE_EXPECTATIONS_ARE_ALLOWED,
      errors: [{ messageId: "comment", line: 1 }],
    },
    {
      name: "an ordinary comment in a file that may hold type expectations",
      code: "// the rate of the stream\nconst rate = 30;",
      options: WHERE_TYPE_EXPECTATIONS_ARE_ALLOWED,
      errors: [{ messageId: "comment", line: 1 }],
    },
    {
      name: "a type expectation that does not open the comment, in a file that may hold one",
      code: '// see @ts-expect-error a third kind\nconst kind: Kind = "third";',
      options: WHERE_TYPE_EXPECTATIONS_ARE_ALLOWED,
      errors: [{ messageId: "comment", line: 1 }],
    },
    {
      name: "a directive that would silence another rule",
      code: "// eslint-disable-next-line no-console\nconsole.log(30);",
      errors: [{ messageId: "comment", line: 1 }],
    },
  ],
});
