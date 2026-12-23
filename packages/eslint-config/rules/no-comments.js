const A_TYPE_EXPECTATION = /^\s*@ts-expect-error\s+\S/;

const A_SHEBANG = "Shebang";

export const noComments = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Refuse comments: a name carries the meaning, and a comment drifts from the code it sits on",
    },
    schema: [
      {
        type: "object",
        properties: { allowTypeExpectations: { type: "boolean" } },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{ allowTypeExpectations: false }],
    messages: {
      comment:
        "Comments are not written in this repository. Say it in a name, or in the message of the rule or the test that holds it.",
    },
  },
  create(context) {
    const [{ allowTypeExpectations }] = context.options;

    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type === A_SHEBANG) {
            continue;
          }

          if (allowTypeExpectations && A_TYPE_EXPECTATION.test(comment.value)) {
            continue;
          }

          context.report({ loc: comment.loc, messageId: "comment" });
        }
      },
    };
  },
};
