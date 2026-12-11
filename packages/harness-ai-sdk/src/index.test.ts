import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { generateText, type ToolExecutionOptions } from "ai";
import { MockLanguageModelV3 } from "ai/test";
import { afterEach, expect, test, vi } from "vitest";
import {
  describeEval,
  getHarnessRunFromError,
  messagesToTranscriptEvents,
  spansByKind,
  toolCalls,
} from "vitest-evals";
import type {
  Harness,
  HarnessContext,
  JsonValue,
  NormalizedSession,
} from "vitest-evals/harness";
import { z } from "zod";
import { aiSdkHarness, type AiSdkToolset } from "./index";

type RefundDecision = {
  status: "approved" | "denied";
};
type Equal<TActual, TExpected> = (<T>() => T extends TActual ? 1 : 2) extends <
  T,
>() => T extends TExpected ? 1 : 2
  ? true
  : false;
type Expect<T extends true> = T;
type HarnessOutput<THarness> = THarness extends Harness<any, infer TOutput>
  ? TOutput
  : never;

function firstAssistantToolCall(session: NormalizedSession) {
  return session.events.find((event) => event.type === "tool_call");
}

const typedRunOutputHarness = aiSdkHarness({
  run: async (): Promise<{ output: RefundDecision }> => ({
    output: {
      status: "approved",
    },
  }),
});
type _AiSdkRunOutput = Expect<
  Equal<HarnessOutput<typeof typedRunOutputHarness>, RefundDecision>
>;

const optionalRunOutputHarness = aiSdkHarness({
  run: async (): Promise<{ output?: RefundDecision }> => ({}),
});
type _AiSdkOptionalRunOutput = Expect<
  Equal<
    HarnessOutput<typeof optionalRunOutputHarness>,
    RefundDecision | undefined
  >
>;

const typedObjectOutputHarness = aiSdkHarness({
  run: async (): Promise<{ object: RefundDecision }> => ({
    object: {
      status: "approved",
    },
  }),
});
type _AiSdkObjectOutput = Expect<
  Equal<HarnessOutput<typeof typedObjectOutputHarness>, RefundDecision>
>;

const typedTextOutputHarness = aiSdkHarness({
  run: async (): Promise<{ text: string }> => ({
    text: "approved",
  }),
});
type _AiSdkTextOutput = Expect<
  Equal<HarnessOutput<typeof typedTextOutputHarness>, string>
>;

const nonJsonRunOutputHarness = aiSdkHarness({
  run: async (): Promise<{ output: Date }> => ({
    output: new Date("2026-01-01T00:00:00.000Z"),
  }),
});
type _AiSdkNonJsonRunOutput = Expect<
  Equal<HarnessOutput<typeof nonJsonRunOutputHarness>, undefined>
>;

const typedAgentOutputHarness = aiSdkHarness({
  agent: {
    run: async (_input: string): Promise<{ output: RefundDecision }> => ({
      output: {
        status: "approved",
      },
    }),
  },
});
type _AiSdkAgentOutput = Expect<
  Equal<HarnessOutput<typeof typedAgentOutputHarness>, RefundDecision>
>;

const nonJsonAgentOutputHarness = aiSdkHarness({
  agent: {
    generate: async (_input: string): Promise<{ output: Date }> => ({
      output: new Date("2026-01-01T00:00:00.000Z"),
    }),
  },
});
type _AiSdkNonJsonAgentOutput = Expect<
  Equal<HarnessOutput<typeof nonJsonAgentOutputHarness>, undefined>
>;

const broadResultFieldHarness = aiSdkHarness({
  run: async () => ({
    result: {
      status: "approved",
    },
  }),
});
type _AiSdkResultFieldOutput = Expect<
  Equal<HarnessOutput<typeof broadResultFieldHarness>, undefined>
>;

let replayDir: string | undefined;

afterEach(() => {
  vi.unstubAllEnvs();
  if (replayDir) {
    rmSync(replayDir, { recursive: true, force: true });
    replayDir = undefined;
  }
});

function createHarnessContext(_metadata?: unknown) {
  return {
    artifacts: {},
    setArtifact: vi.fn(),
  };
}

const generateTextLikeResult = {
  text: '{"status":"approved","invoiceId":"inv_123","refundId":"rf_inv_123"}',
  steps: [
    {
      stepNumber: 0,
      model: {
        provider: "openai",
        modelId: "gpt-4o-mini",
      },
      text: "",
      content: [],
      reasoningText: undefined,
      finishReason: "tool-calls",
      rawFinishReason: "tool_calls",
      toolCalls: [
        {
          type: "tool-call",
          toolCallId: "call_lookup",
          toolName: "lookupInvoice",
          input: {
            invoiceId: "inv_123",
          },
        },
        {
          type: "tool-call",
          toolCallId: "call_refund",
          toolName: "createRefund",
          input: {
            invoiceId: "inv_123",
            amount: 4200,
          },
        },
      ],
      toolResults: [
        {
          type: "tool-result",
          toolCallId: "call_lookup",
          toolName: "lookupInvoice",
          input: {
            invoiceId: "inv_123",
          },
          output: {
            invoiceId: "inv_123",
            refundable: true,
          },
        },
        {
          type: "tool-result",
          toolCallId: "call_refund",
          toolName: "createRefund",
          input: {
            invoiceId: "inv_123",
            amount: 4200,
          },
          output: {
            refundId: "rf_inv_123",
            status: "submitted",
          },
        },
      ],
      usage: {
        inputTokens: 10,
        inputTokenDetails: {
          noCacheTokens: 10,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
        },
        outputTokens: 4,
        outputTokenDetails: {
          textTokens: 4,
          reasoningTokens: 0,
        },
        totalTokens: 14,
      },
      response: {
        messages: [],
      },
    },
    {
      stepNumber: 1,
      model: {
        provider: "openai",
        modelId: "gpt-4o-mini",
      },
      text: '{"status":"approved","invoiceId":"inv_123","refundId":"rf_inv_123"}',
      content: [],
      reasoningText: undefined,
      finishReason: "stop",
      rawFinishReason: "stop",
      toolCalls: [],
      toolResults: [],
      usage: {
        inputTokens: 3,
        inputTokenDetails: {
          noCacheTokens: 3,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
        },
        outputTokens: 4,
        outputTokenDetails: {
          textTokens: 4,
          reasoningTokens: 0,
        },
        totalTokens: 7,
      },
      response: {
        messages: [],
      },
    },
  ],
  totalUsage: {
    inputTokens: 13,
    inputTokenDetails: {
      noCacheTokens: 13,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    },
    outputTokens: 8,
    outputTokenDetails: {
      textTokens: 8,
      reasoningTokens: 0,
    },
    totalTokens: 21,
  },
} as const;

describeEval(
  "ai-sdk harness adapter",
  {
    harness: aiSdkHarness({
      run: async () => ({
        ...generateTextLikeResult,
        object: {
          status: "approved",
          invoiceId: "inv_123",
          refundId: "rf_inv_123",
        },
      }),
    }),
  },
  (it) => {
    it("normalizes explicit harness runs", async ({ run }) => {
      const result = await run("Refund invoice inv_123");

      expect(result.output).toEqual({
        status: "approved",
        invoiceId: "inv_123",
        refundId: "rf_inv_123",
      });
      expect(result.usage).toMatchObject({
        provider: "openai",
        model: "gpt-4o-mini",
        totalTokens: 21,
        toolCalls: 2,
      });
      expect(result.session.provider).toBe("openai");
      expect(result.session.model).toBe("gpt-4o-mini");
      expect(result.session.events).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            role: "assistant",
            content:
              '{"status":"approved","invoiceId":"inv_123","refundId":"rf_inv_123"}',
          }),
        ]),
      );
      expect(toolCalls(result.session)).toMatchObject([
        {
          name: "lookupInvoice",
          arguments: {
            invoiceId: "inv_123",
          },
          result: {
            invoiceId: "inv_123",
            refundable: true,
          },
        },
        {
          name: "createRefund",
          arguments: {
            invoiceId: "inv_123",
            amount: 4200,
          },
          result: {
            refundId: "rf_inv_123",
            status: "submitted",
          },
        },
      ]);
      expect(spansByKind(result, "run")).toMatchObject([
        {
          name: "ai-sdk",
          status: "ok",
          attributes: {
            "gen_ai.workflow.name": "ai-sdk",
            "gen_ai.operation.name": "invoke_workflow",
          },
        },
      ]);
      expect(spansByKind(result, "model")).toMatchObject([
        {
          name: "ai-sdk step 0",
          attributes: {
            "gen_ai.provider.name": "openai",
            "gen_ai.request.model": "gpt-4o-mini",
            "gen_ai.usage.input_tokens": 10,
          },
        },
        {
          name: "ai-sdk step 1",
          attributes: {
            "gen_ai.provider.name": "openai",
            "gen_ai.request.model": "gpt-4o-mini",
            "gen_ai.usage.output_tokens": 4,
          },
        },
      ]);
      expect(spansByKind(result, "tool")).toEqual([]);
    });
  },
);

describeEval(
  "ai-sdk harness adapter custom entrypoint",
  {
    harness: aiSdkHarness({
      agent: () => {
        const generate = vi.fn(
          async (
            _input: string,
            runtime: { tools: Record<string, never> },
          ) => ({
            object: {
              status: "approved",
            },
            steps: [
              {
                stepNumber: 0,
                model: {
                  provider: "openai",
                  modelId: "gpt-4o-mini",
                },
                text: '{"status":"approved"}',
                content: [],
                reasoningText: undefined,
                finishReason: "stop",
                rawFinishReason: "stop",
                toolCalls: [],
                toolResults: [],
                usage: {
                  inputTokens: 5,
                  inputTokenDetails: {
                    noCacheTokens: 5,
                    cacheReadTokens: 0,
                    cacheWriteTokens: 0,
                  },
                  outputTokens: 2,
                  outputTokenDetails: {
                    textTokens: 2,
                    reasoningTokens: 0,
                  },
                  totalTokens: 7,
                },
                response: {
                  messages: [],
                },
              },
            ],
            totalUsage: {
              inputTokens: 5,
              inputTokenDetails: {
                noCacheTokens: 5,
                cacheReadTokens: 0,
                cacheWriteTokens: 0,
              },
              outputTokens: 2,
              outputTokenDetails: {
                textTokens: 2,
                reasoningTokens: 0,
              },
              totalTokens: 7,
            },
          }),
        );

        return {
          generate,
        };
      },
    }),
  },
  (it) => {
    it("supports custom agent entrypoints", async ({ run }) => {
      const result = await run("Generate structured output");

      expect(result.output).toEqual({
        status: "approved",
      });
      expect(result.session.events).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            role: "assistant",
            content: '{"status":"approved"}',
          }),
        ]),
      );
    });
  },
);

test("default agent run receives wrapped runtime tools", async () => {
  const execute = vi.fn(async ({ invoiceId }: { invoiceId: string }) => ({
    invoiceId,
    refundable: true,
  }));
  const run = vi.fn(
    async (
      _input: string,
      runtime: {
        tools: {
          lookupInvoice: {
            execute: NonNullable<
              AiSdkToolset<string>["lookupInvoice"]["execute"]
            >;
          };
        };
      },
    ) => {
      const output = await runtime.tools.lookupInvoice.execute?.(
        {
          invoiceId: "inv_123",
        },
        {
          toolCallId: "call_lookup",
          messages: [],
        } satisfies ToolExecutionOptions,
      );

      return {
        text: '{"status":"approved"}',
        object: {
          status: "approved",
        },
        steps: [
          {
            stepNumber: 0,
            model: {
              provider: "openai",
              modelId: "gpt-4o-mini",
            },
            text: '{"status":"approved"}',
            content: [],
            reasoningText: undefined,
            finishReason: "stop",
            rawFinishReason: "stop",
            toolCalls: [
              {
                type: "tool-call",
                toolCallId: "call_lookup",
                toolName: "lookupInvoice",
                input: {
                  invoiceId: "inv_123",
                },
              },
            ],
            toolResults: [
              {
                type: "tool-result",
                toolCallId: "call_lookup",
                toolName: "lookupInvoice",
                input: {
                  invoiceId: "inv_123",
                },
                output,
              },
            ],
            usage: {
              inputTokens: 5,
              inputTokenDetails: {
                noCacheTokens: 5,
                cacheReadTokens: 0,
                cacheWriteTokens: 0,
              },
              outputTokens: 2,
              outputTokenDetails: {
                textTokens: 2,
                reasoningTokens: 0,
              },
              totalTokens: 7,
            },
            response: {
              messages: [],
            },
          },
        ],
      };
    },
  );

  const harness = aiSdkHarness({
    agent: () => ({
      run,
    }),
    tools: {
      lookupInvoice: {
        inputSchema: z.object({
          invoiceId: z.string(),
        }),
        execute,
      },
    } satisfies AiSdkToolset<string>,
  });

  const result = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(run).toHaveBeenCalledTimes(1);
  expect(execute).toHaveBeenCalledTimes(1);
  expect(result.output).toEqual({
    status: "approved",
  });
  expect(toolCalls(result.session)).toMatchObject([
    {
      name: "lookupInvoice",
      arguments: {
        invoiceId: "inv_123",
      },
      result: {
        invoiceId: "inv_123",
        refundable: true,
      },
    },
  ]);
  expect(spansByKind(result, "tool")).toEqual([]);
});

test("supports run as the custom entrypoint", async () => {
  const run = vi.fn(async ({ input }: { input: string }) => ({
    text: "approved",
    object: {
      status: "approved",
      input,
    },
  }));
  const harness = aiSdkHarness({
    run,
  });

  const result = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(run).toHaveBeenCalledWith(
    expect.objectContaining({
      input: "Refund invoice inv_123",
    }),
  );
  expect(result.output).toEqual({
    status: "approved",
    input: "Refund invoice inv_123",
  });
});

test("infers app output from getter-backed generateText results", async () => {
  const harness = aiSdkHarness({
    run: async ({ input }) =>
      generateText({
        model: new MockLanguageModelV3({
          doGenerate: async () => ({
            content: [{ type: "text", text: `approved: ${input}` }],
            finishReason: { unified: "stop", raw: "stop" },
            usage: {
              inputTokens: {
                total: 3,
                noCache: 3,
                cacheRead: 0,
                cacheWrite: 0,
              },
              outputTokens: { total: 2, text: 2, reasoning: 0 },
            },
            warnings: [],
          }),
        }),
        prompt: input,
      }),
  });

  const result = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(result.output).toBe("approved: Refund invoice inv_123");
});

test("skips output getters that throw", async () => {
  class ResultWithoutStructuredOutput {
    get output(): never {
      throw new Error("No output specified.");
    }

    get text() {
      return "approved";
    }
  }
  const harness = aiSdkHarness({
    run: async () => new ResultWithoutStructuredOutput(),
  });

  const result = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(result.output).toBe("approved");
});

test("does not infer app output from arbitrary custom result shapes", async () => {
  const objectHarness = aiSdkHarness({
    run: async () => ({
      decision: {
        status: "approved",
      },
    }),
  });
  const primitiveHarness = aiSdkHarness({
    run: async () => "approved",
  });
  const nonJsonOutputHarness = aiSdkHarness({
    run: async () => ({
      output: new Date("2026-01-01T00:00:00.000Z"),
    }),
  });
  const invalidArrayOutputHarness = aiSdkHarness({
    run: async () => ({
      output: [1, new Date("2026-01-01T00:00:00.000Z")],
      text: "approved",
    }),
  });

  const objectResult = await objectHarness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );
  const primitiveResult = await primitiveHarness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );
  const nonJsonOutputResult = await nonJsonOutputHarness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );
  const invalidArrayOutputResult = await invalidArrayOutputHarness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(objectResult.output).toBeUndefined();
  expect(primitiveResult.output).toBeUndefined();
  expect(nonJsonOutputResult.output).toBeUndefined();
  expect(invalidArrayOutputResult.output).toBeUndefined();
});

test("supports a typed output selector with inferred diagnostics", async () => {
  const output = vi.fn(
    ({ result }: { result: { object: { status: string } } }) => result.object,
  );
  const harness = aiSdkHarness({
    run: async () => ({
      usage: {
        totalTokens: 7,
      },
      object: {
        status: "approved",
      },
    }),
    output,
  });

  const result = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(output).toHaveBeenCalledTimes(1);
  expect(result.output).toEqual({
    status: "approved",
  });
  expect(result.session.events).toMatchObject([
    {
      role: "user",
      content: "Refund invoice inv_123",
    },
    {
      role: "assistant",
      content: {
        status: "approved",
      },
    },
  ]);
  expect(result.usage.totalTokens).toBe(7);
});

test("attaches runtime tool calls when custom run succeeds without SDK steps", async () => {
  const execute = vi.fn(async ({ invoiceId }: { invoiceId: string }) => ({
    invoiceId,
    refundable: true,
  }));
  const harness = aiSdkHarness({
    tools: {
      lookupInvoice: {
        inputSchema: z.object({
          invoiceId: z.string(),
        }),
        execute,
      },
    } satisfies AiSdkToolset<string>,
    run: async ({ runtime }) => {
      const toolResult = await runtime.tools.lookupInvoice.execute?.(
        {
          invoiceId: "inv_123",
        },
        {
          toolCallId: "call_lookup",
          messages: [],
        } satisfies ToolExecutionOptions,
      );

      return {
        object: {
          status: "approved",
        },
      };
    },
  });

  const result = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(result.usage.toolCalls).toBe(1);
  expect(toolCalls(result.session)).toMatchObject([
    {
      name: "lookupInvoice",
      arguments: {
        invoiceId: "inv_123",
      },
      result: {
        invoiceId: "inv_123",
        refundable: true,
      },
    },
  ]);
  expect(result.session.events).toMatchObject([
    {
      role: "user",
      content: "Refund invoice inv_123",
    },
    {
      type: "tool_call",
      id: "call_lookup",
      name: "lookupInvoice",
    },
    {
      type: "tool_result",
      toolCallId: "call_lookup",
      name: "lookupInvoice",
    },
    {
      role: "assistant",
      content: {
        status: "approved",
      },
    },
  ]);
});

test("ignores app-owned steps fields that are not AI SDK steps", async () => {
  const execute = vi.fn(async ({ invoiceId }: { invoiceId: string }) => ({
    invoiceId,
    refundable: true,
  }));
  const harness = aiSdkHarness({
    tools: {
      lookupInvoice: {
        inputSchema: z.object({
          invoiceId: z.string(),
        }),
        execute,
      },
    } satisfies AiSdkToolset<string>,
    run: async ({ runtime }) => {
      await runtime.tools.lookupInvoice.execute?.(
        {
          invoiceId: "inv_123",
        },
        {
          toolCallId: "call_lookup",
          messages: [],
        } satisfies ToolExecutionOptions,
      );

      return {
        object: {
          status: "approved",
        },
        steps: [
          {
            label: "domain workflow step",
          },
        ],
      };
    },
  });

  const result = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(result.usage.toolCalls).toBe(1);
  expect(toolCalls(result.session)).toMatchObject([
    {
      name: "lookupInvoice",
      result: {
        invoiceId: "inv_123",
        refundable: true,
      },
    },
  ]);
});

test("does not count runtime tool calls when custom run returns an explicit session", async () => {
  const execute = vi.fn(async ({ invoiceId }: { invoiceId: string }) => ({
    invoiceId,
    refundable: true,
  }));
  const session = {
    events: [
      {
        type: "message",
        role: "user",
        content: "Refund invoice inv_123",
      },
      {
        type: "message",
        role: "assistant",
        content: {
          status: "approved",
        },
      },
    ],
  } satisfies NormalizedSession;
  const harness = aiSdkHarness({
    tools: {
      lookupInvoice: {
        inputSchema: z.object({
          invoiceId: z.string(),
        }),
        execute,
      },
    } satisfies AiSdkToolset<string>,
    run: async ({ runtime }) => {
      const toolResult = await runtime.tools.lookupInvoice.execute?.(
        {
          invoiceId: "inv_123",
        },
        {
          toolCallId: "call_lookup",
          messages: [],
        } satisfies ToolExecutionOptions,
      );
      const invoiceId =
        toolResult && !(Symbol.asyncIterator in toolResult)
          ? toolResult.invoiceId
          : undefined;

      return {
        session,
        object: {
          status: "approved",
          invoiceId,
        },
      };
    },
  });

  const result = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(result.output).toEqual({
    status: "approved",
    invoiceId: "inv_123",
  });
  expect(result.usage.toolCalls).toBeUndefined();
  expect(result.session).toEqual(session);
  expect(toolCalls(result.session)).toEqual([]);
});

test("counts explicit session tool calls when custom run also returns steps", async () => {
  const session = {
    events: [
      {
        type: "message",
        role: "user",
        content: "Refund invoice inv_123",
      },
      {
        type: "message",
        role: "assistant",
        content: {
          status: "approved",
        },
      },
    ],
  } satisfies NormalizedSession;
  const harness = aiSdkHarness({
    run: async () => ({
      session,
      object: {
        status: "approved",
      },
      steps: [
        {
          content: [],
          toolCalls: [
            {
              toolCallId: "call_lookup",
              toolName: "lookupInvoice",
              input: {
                invoiceId: "inv_123",
              },
            },
          ],
          toolResults: [],
          usage: {
            inputTokens: 5,
            outputTokens: 2,
            totalTokens: 7,
          },
        },
      ],
    }),
  });

  const result = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(result.usage).toMatchObject({
    inputTokens: 5,
    outputTokens: 2,
    totalTokens: 7,
  });
  expect(result.usage.toolCalls).toBeUndefined();
  expect(result.session).toEqual(session);
  expect(toolCalls(result.session)).toEqual([]);
});

test("attaches partial runtime tool calls when custom run errors", async () => {
  const execute = vi.fn(async ({ invoiceId }: { invoiceId: string }) => ({
    invoiceId,
    refundable: true,
  }));
  const harness = aiSdkHarness({
    tools: {
      lookupInvoice: {
        inputSchema: z.object({
          invoiceId: z.string(),
        }),
        execute,
      },
    } satisfies AiSdkToolset<string>,
    run: async ({ runtime }) => {
      await runtime.tools.lookupInvoice.execute?.(
        {
          invoiceId: "inv_123",
        },
        {
          toolCallId: "call_lookup",
          messages: [],
        } satisfies ToolExecutionOptions,
      );

      throw new Error("agent failed after tool call");
    },
  });

  const error = await harness
    .run("Refund invoice inv_123", createHarnessContext({}))
    .catch((caughtError) => caughtError);
  const run = getHarnessRunFromError(error);

  expect(execute).toHaveBeenCalledTimes(1);
  expect(run).toBeDefined();
  expect(run?.usage.toolCalls).toBe(1);
  expect(toolCalls(run!.session)).toMatchObject([
    {
      name: "lookupInvoice",
      arguments: {
        invoiceId: "inv_123",
      },
      result: {
        invoiceId: "inv_123",
        refundable: true,
      },
    },
  ]);
  expect(run?.session.events).toMatchObject([
    {
      type: "message",
      role: "user",
      content: "Refund invoice inv_123",
    },
    {
      type: "tool_call",
      id: "call_lookup",
      name: "lookupInvoice",
    },
    {
      type: "tool_result",
      toolCallId: "call_lookup",
      name: "lookupInvoice",
      content: {
        invoiceId: "inv_123",
        refundable: true,
      },
    },
  ]);
  expect(spansByKind(run!, "run")).toMatchObject([
    {
      status: "error",
      error: {
        message: "agent failed after tool call",
      },
    },
  ]);
  expect(spansByKind(run!, "tool")).toEqual([]);
});

test("attaches a failed run when agent setup fails", async () => {
  const setupHarness = aiSdkHarness({
    agent: async ({ context }) => {
      context.setArtifact("setup", "failed");
      throw new Error("agent setup failed");
    },
  });
  const context = {
    artifacts: {} as Record<string, JsonValue>,
    setArtifact: vi.fn((name: string, value: JsonValue) => {
      context.artifacts[name] = value;
    }),
  };

  const error = await setupHarness
    .run("Refund invoice inv_123", context)
    .catch((caughtError) => caughtError);
  const run = getHarnessRunFromError(error);

  expect(run?.artifacts).toEqual({
    setup: "failed",
  });
  expect(run?.errors).toEqual([
    {
      type: "Error",
      message: "agent setup failed",
    },
  ]);
  expect(run?.traces?.[0]?.metadata).toEqual({
    source: "harness-ai-sdk",
  });
  expect(spansByKind(run!, "run")).toMatchObject([
    {
      status: "error",
      attributes: {
        "gen_ai.operation.name": "invoke_workflow",
      },
      error: {
        message: "agent setup failed",
      },
    },
  ]);
});

test("omits empty runtime tool error content when custom run errors", async () => {
  const harness = aiSdkHarness({
    tools: {
      lookupInvoice: {
        inputSchema: z.object({
          invoiceId: z.string(),
        }),
        execute: async (
          _input: { invoiceId: string },
          _execution: ToolExecutionOptions,
        ) => {
          throw new Error("");
        },
      },
    } satisfies AiSdkToolset<string>,
    run: async ({ runtime }) => {
      await runtime.tools.lookupInvoice.execute?.(
        {
          invoiceId: "inv_123",
        },
        {
          toolCallId: "call_lookup",
          messages: [],
        } satisfies ToolExecutionOptions,
      );
    },
  });

  const error = await harness
    .run("Refund invoice inv_123", createHarnessContext({}))
    .catch((caughtError) => caughtError);
  const run = getHarnessRunFromError(error);

  expect(run).toBeDefined();
  expect(toolCalls(run!.session)).toMatchObject([
    {
      name: "lookupInvoice",
      error: {
        message: "",
        type: "Error",
      },
    },
  ]);
  expect(run?.session.events).toMatchObject([
    {
      type: "message",
      role: "user",
      content: "Refund invoice inv_123",
    },
    {
      type: "tool_call",
      id: "call_lookup",
      name: "lookupInvoice",
    },
    {
      type: "tool_result",
      toolCallId: "call_lookup",
      name: "lookupInvoice",
      error: {
        message: "",
        type: "Error",
      },
    },
  ]);
  expect(run?.session.events[2]).not.toHaveProperty("content");
});

test("attaches successful runtime tool calls from custom runs", async () => {
  const execute = vi.fn(async () => null);
  const harness = aiSdkHarness({
    tools: {
      lookupInvoice: {
        inputSchema: z.object({
          invoiceId: z.string(),
        }),
        execute,
      },
    } satisfies AiSdkToolset<string>,
    run: async ({ runtime }) => {
      await runtime.tools.lookupInvoice.execute?.(
        {
          invoiceId: "inv_123",
        },
        {
          toolCallId: "call_lookup",
          messages: [],
        } satisfies ToolExecutionOptions,
      );

      return {
        text: '{"status":"approved"}',
        object: {
          status: "approved",
        },
      };
    },
  });

  const run = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(execute).toHaveBeenCalledTimes(1);
  expect(run.usage.toolCalls).toBe(1);
  expect(toolCalls(run.session)).toMatchObject([
    {
      name: "lookupInvoice",
      arguments: {
        invoiceId: "inv_123",
      },
      result: null,
    },
  ]);
  expect(run.session.events).toMatchObject([
    {
      role: "user",
      content: "Refund invoice inv_123",
    },
    {
      type: "tool_call",
      id: "call_lookup",
      name: "lookupInvoice",
    },
    {
      type: "tool_result",
      toolCallId: "call_lookup",
      name: "lookupInvoice",
      content: null,
    },
    {
      role: "assistant",
      content: {
        status: "approved",
      },
    },
  ]);
});

test("marks step-derived tool messages as errors when the tool call failed", async () => {
  const harness = aiSdkHarness({
    run: async () => ({
      text: "done",
      steps: [
        {
          stepNumber: 0,
          model: {
            provider: "openai",
            modelId: "gpt-4o-mini",
          },
          text: "",
          content: [],
          reasoningText: undefined,
          finishReason: "stop",
          rawFinishReason: "stop",
          toolCalls: [
            {
              type: "tool-call",
              toolCallId: "call_lookup",
              toolName: "lookupInvoice",
              input: {
                invoiceId: "inv_123",
              },
              invalid: true,
              error: "missing invoice context",
            },
          ],
          toolResults: [
            {
              type: "tool-result",
              toolCallId: "call_lookup",
              toolName: "lookupInvoice",
              input: {
                invoiceId: "inv_123",
              },
              output: {
                message: "missing invoice context",
              },
            },
          ],
          usage: {
            inputTokens: 5,
            inputTokenDetails: {
              noCacheTokens: 5,
            },
            outputTokens: 2,
            outputTokenDetails: {
              textTokens: 2,
            },
            totalTokens: 7,
          },
          response: {
            messages: [],
          },
        },
      ],
    }),
  });

  const run = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(toolCalls(run.session)).toMatchObject([
    {
      name: "lookupInvoice",
      error: {
        message: "missing invoice context",
      },
    },
  ]);
  expect(run.session.events).toHaveLength(5);
  expect(run.session.events).toMatchObject([
    {
      type: "message",
      role: "user",
      content: "Refund invoice inv_123",
    },
    {
      type: "message",
      role: "assistant",
    },
    {
      type: "tool_call",
      id: "call_lookup",
      name: "lookupInvoice",
    },
    {
      type: "tool_result",
      toolCallId: "call_lookup",
      name: "lookupInvoice",
      content: {
        message: "missing invoice context",
      },
      error: {
        message: "missing invoice context",
      },
    },
    {
      type: "message",
      role: "assistant",
      content: "done",
    },
  ]);
});

test("does not add app-side runtime calls to transcript when SDK steps are present", async () => {
  const execute = vi.fn(async ({ invoiceId }: { invoiceId: string }) => ({
    invoiceId,
    refundable: true,
  }));
  const harness = aiSdkHarness({
    tools: {
      lookupInvoice: {
        inputSchema: z.object({
          invoiceId: z.string(),
        }),
        execute,
      },
    } satisfies AiSdkToolset<string>,
    run: async ({ runtime }) => {
      await runtime.tools.lookupInvoice.execute?.(
        {
          invoiceId: "inv_prefetch",
        },
        {
          toolCallId: "call_prefetch",
          messages: [],
        } satisfies ToolExecutionOptions,
      );

      return {
        text: "approved",
        steps: [
          {
            stepNumber: 0,
            model: {
              provider: "openai",
              modelId: "gpt-4o-mini",
            },
            text: "approved",
            content: [],
            reasoningText: undefined,
            finishReason: "stop",
            rawFinishReason: "stop",
            toolCalls: [],
            toolResults: [],
            usage: {
              inputTokens: 5,
              inputTokenDetails: {
                noCacheTokens: 5,
              },
              outputTokens: 2,
              outputTokenDetails: {
                textTokens: 2,
              },
              totalTokens: 7,
            },
            response: {
              messages: [],
            },
          },
        ],
      };
    },
  });

  const run = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(execute).toHaveBeenCalledTimes(1);
  expect(run.usage.toolCalls).toBeUndefined();
  expect(toolCalls(run.session)).toEqual([]);
  expect(run.session.events).toMatchObject([
    {
      role: "user",
      content: "Refund invoice inv_123",
    },
    {
      role: "assistant",
      content: "approved",
    },
  ]);
});

test("creates a fresh agent for each explicit run", async () => {
  const run = vi.fn(async () => ({
    object: {
      status: "approved",
    },
  }));
  const agentFactory = vi.fn(() => ({
    run,
  }));
  const harness = aiSdkHarness({
    agent: agentFactory,
  });
  const context = createHarnessContext({});

  await harness.run("Refund invoice inv_123", context);
  await harness.run("Refund invoice inv_123", context);

  expect(agentFactory).toHaveBeenCalledTimes(2);
  expect(run).toHaveBeenCalledTimes(2);
});

test("passes run input and context to agent factories", async () => {
  const agentFactory = vi.fn(
    ({
      input,
      context,
    }: {
      input: string;
      context: HarnessContext;
    }) => {
      context.setArtifact("preparedInput", input);

      return {
        run: async (runInput: string) => ({
          object: {
            status: "approved",
            input: runInput,
            preparedInput: input,
          },
        }),
      };
    },
  );
  const harness = aiSdkHarness({
    agent: agentFactory,
  });
  const context = createHarnessContext();

  const result = await harness.run("Refund invoice inv_123", context);

  expect(agentFactory).toHaveBeenCalledWith(
    expect.objectContaining({
      input: "Refund invoice inv_123",
      context: expect.objectContaining({
        artifacts: expect.any(Object),
      }),
    }),
  );
  expect(context.setArtifact).toHaveBeenCalledWith(
    "preparedInput",
    "Refund invoice inv_123",
  );
  expect(result.output).toEqual({
    status: "approved",
    input: "Refund invoice inv_123",
    preparedInput: "Refund invoice inv_123",
  });
});

test("normalizes domain results that resemble harness runs", async () => {
  const output = vi.fn(
    ({
      context,
      result,
    }: {
      context: HarnessContext;
      result: { object: { status: string } };
    }) => {
      expect(context.artifacts).toEqual({});
      return result.object;
    },
  );
  const harness = aiSdkHarness({
    run: async () => ({
      usage: {
        totalTokens: 7,
      },
      errors: [],
      object: {
        status: "approved",
      },
    }),
    output,
  });

  const run = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext(),
  );

  expect(run.output).toEqual({
    status: "approved",
  });
  expect(output).toHaveBeenCalledTimes(1);
  expect(run.session.events).toEqual([
    {
      type: "message",
      role: "user",
      content: "Refund invoice inv_123",
    },
    {
      type: "message",
      role: "assistant",
      content: {
        status: "approved",
      },
    },
  ]);
  expect(run.usage.totalTokens).toBe(7);
});

test("aggregates per-step usage when total usage is missing", async () => {
  const harness = aiSdkHarness({
    run: async () => ({
      text: "approved",
      usage: {
        inputTokens: 100,
        outputTokens: 100,
        totalTokens: 200,
      },
      steps: [
        {
          stepNumber: 0,
          model: {
            provider: "openai",
            modelId: "gpt-4o-mini",
          },
          text: "",
          content: [],
          reasoningText: undefined,
          finishReason: "tool-calls",
          rawFinishReason: "tool_calls",
          toolCalls: [],
          toolResults: [],
          usage: {
            inputTokens: 3,
            inputTokenDetails: {
              cacheReadTokens: 1,
            },
            outputTokens: 2,
            outputTokenDetails: {
              reasoningTokens: 1,
            },
            totalTokens: 5,
          },
          response: {
            messages: [],
          },
        },
        {
          stepNumber: 1,
          model: {
            provider: "openai",
            modelId: "gpt-4o-mini",
          },
          text: "approved",
          content: [],
          reasoningText: undefined,
          finishReason: "stop",
          rawFinishReason: "stop",
          toolCalls: [],
          toolResults: [],
          usage: {
            inputTokens: 4,
            inputTokenDetails: {
              cacheReadTokens: 2,
            },
            outputTokens: 6,
            outputTokenDetails: {
              reasoningTokens: 3,
            },
            totalTokens: 10,
          },
          response: {
            messages: [],
          },
        },
      ],
    }),
  });

  const run = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(run.usage).toMatchObject({
    provider: "openai",
    model: "gpt-4o-mini",
    inputTokens: 7,
    outputTokens: 8,
    reasoningTokens: 4,
    totalTokens: 15,
    metadata: {
      cacheReadTokens: 3,
    },
  });
});

test("handles step-like results without model metadata", async () => {
  const harness = aiSdkHarness({
    run: async () => ({
      text: "approved",
      steps: [
        {
          text: "approved",
          usage: {
            inputTokens: 3,
            outputTokens: 4,
          },
        },
      ],
    }),
  });

  const run = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(run.session.provider).toBeUndefined();
  expect(run.session.model).toBeUndefined();
  expect(run.usage).toMatchObject({
    inputTokens: 3,
    outputTokens: 4,
    totalTokens: 7,
  });
});

test("ignores malformed AI SDK usage fields", async () => {
  const harness = aiSdkHarness({
    run: async () => ({
      text: "approved",
      usage: {
        inputTokens: "3",
      },
    }),
  });

  const run = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(run.usage).toEqual({});
});

test("normalizes arrays and empty objects without dropping positions", async () => {
  const harness = aiSdkHarness({
    run: async () => ({
      object: {
        values: [1, null, {}, 3],
        empty: {},
        nested: {
          kept: "yes",
        },
      },
      steps: [
        {
          stepNumber: 0,
          model: {
            provider: "openai",
            modelId: "gpt-4o-mini",
          },
          text: "",
          content: [],
          reasoningText: undefined,
          finishReason: "tool-calls",
          rawFinishReason: "tool_calls",
          toolCalls: [
            {
              type: "tool-call",
              toolCallId: "call_lookup",
              toolName: "lookupInvoice",
              input: {
                values: [1, undefined, 3],
                empty: {},
              },
            },
          ],
          toolResults: [
            {
              type: "tool-result",
              toolCallId: "call_lookup",
              toolName: "lookupInvoice",
              input: {
                values: [1, undefined, 3],
                empty: {},
              },
              output: {
                values: [undefined, "ok"],
                empty: {},
              },
            },
          ],
          usage: {
            inputTokens: 1,
            outputTokens: 1,
            totalTokens: 2,
          },
          response: {
            messages: [],
          },
        },
      ],
    }),
  });

  const run = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(run.output).toEqual({
    values: [1, null, {}, 3],
    empty: {},
    nested: {
      kept: "yes",
    },
  });
  expect(toolCalls(run.session)).toMatchObject([
    {
      arguments: {
        values: [1, null, 3],
        empty: {},
      },
      result: {
        values: [null, "ok"],
        empty: {},
      },
    },
  ]);
});

test("preserves empty root tool arguments and omits zero tool usage", async () => {
  const harness = aiSdkHarness({
    run: async () => ({
      steps: [
        {
          stepNumber: 0,
          model: {
            provider: "openai",
            modelId: "gpt-4o-mini",
          },
          text: "done",
          content: [],
          reasoningText: undefined,
          finishReason: "stop",
          rawFinishReason: "stop",
          toolCalls: [
            {
              type: "tool-call",
              toolCallId: "call_empty",
              toolName: "checkPolicy",
              input: {},
            },
          ],
          toolResults: [
            {
              type: "tool-result",
              toolCallId: "call_empty",
              toolName: "checkPolicy",
              input: {},
              output: {
                ok: true,
              },
            },
          ],
          response: {
            messages: [],
          },
        },
        {
          stepNumber: 1,
          model: {
            provider: "openai",
            modelId: "gpt-4o-mini",
          },
          text: "done",
          content: [],
          reasoningText: undefined,
          finishReason: "stop",
          rawFinishReason: "stop",
          toolCalls: [],
          toolResults: [],
          response: {
            messages: [],
          },
        },
      ],
    }),
  });

  const run = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(run.usage.toolCalls).toBe(1);
  expect(toolCalls(run.session)[0].arguments).toEqual({});

  const noToolHarness = aiSdkHarness({
    run: async () => ({
      steps: [
        {
          stepNumber: 0,
          model: {
            provider: "openai",
            modelId: "gpt-4o-mini",
          },
          text: "done",
          content: [],
          reasoningText: undefined,
          finishReason: "stop",
          rawFinishReason: "stop",
          toolCalls: [],
          toolResults: [],
          response: {
            messages: [],
          },
        },
      ],
    }),
  });

  const noToolRun = await noToolHarness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(noToolRun.usage.toolCalls).toBeUndefined();
});

test("uses invalid tool call details as the normalized error", async () => {
  const harness = aiSdkHarness({
    run: async () => ({
      steps: [
        {
          stepNumber: 0,
          model: {
            provider: "openai",
            modelId: "gpt-4o-mini",
          },
          text: "",
          content: [],
          reasoningText: undefined,
          finishReason: "error",
          rawFinishReason: "error",
          toolCalls: [
            {
              type: "tool-call",
              toolCallId: "call_invalid",
              toolName: "lookupInvoice",
              input: {
                invoiceId: 123,
              },
              invalid: {
                type: "ZodError",
                message: "Expected string, received number",
              },
            },
          ],
          toolResults: [],
          response: {
            messages: [],
          },
        },
      ],
    }),
  });

  const run = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(toolCalls(run.session)[0]).toMatchObject({
    name: "lookupInvoice",
    status: "pending",
  });
  expect(firstAssistantToolCall(run.session)).toMatchObject({
    id: "call_invalid",
    name: "lookupInvoice",
    metadata: {
      invalid: {
        type: "ZodError",
        message: "Expected string, received number",
      },
    },
  });
});

test("omits undefined step-normalized arguments and results", async () => {
  const harness = aiSdkHarness({
    run: async () => ({
      steps: [
        {
          stepNumber: 0,
          model: {
            provider: "openai",
            modelId: "gpt-4o-mini",
          },
          text: "",
          content: [],
          reasoningText: undefined,
          finishReason: "stop",
          rawFinishReason: "stop",
          toolCalls: [
            {
              type: "tool-call",
              toolCallId: "call_lookup",
              toolName: "lookupInvoice",
              input: "inv_123",
            },
          ],
          toolResults: [
            {
              type: "tool-result",
              toolCallId: "call_lookup",
              toolName: "lookupInvoice",
              input: "inv_123",
              output: undefined,
            },
          ],
          response: {
            messages: [],
          },
        },
      ],
    }),
  });

  const run = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(toolCalls(run.session)[0]).toMatchObject({
    name: "lookupInvoice",
  });
  expect(toolCalls(run.session)[0]).not.toHaveProperty("arguments");
  expect(toolCalls(run.session)[0]).not.toHaveProperty("result");
  const toolMessage = run.session.events.find(
    (event) => event.type === "tool_result",
  );
  expect(toolMessage).toBeDefined();
  expect(toolMessage).not.toHaveProperty("content");
});

test("records and replays opt-in tools in auto mode", async () => {
  replayDir = mkdtempSync(join(process.cwd(), ".tmp-ai-sdk-replay-"));
  vi.stubEnv("VITEST_EVALS_REPLAY_MODE", "auto");
  vi.stubEnv("VITEST_EVALS_REPLAY_DIR", replayDir);

  const execute = vi.fn(async ({ invoiceId }: { invoiceId: string }) => ({
    invoiceId,
    refundable: true,
  }));

  const replayHarness = aiSdkHarness({
    toolReplay: {
      lookupInvoice: true,
    },
    tools: {
      lookupInvoice: {
        inputSchema: z.object({
          invoiceId: z.string(),
        }),
        execute,
      },
    } satisfies AiSdkToolset<string>,
    run: async ({ runtime }) => {
      const lookupInvoice = runtime.tools.lookupInvoice;
      const toolInput = {
        invoiceId: "inv_123",
      };
      const toolOutput = await lookupInvoice.execute?.(toolInput, {
        toolCallId: "call_lookup",
        messages: [],
      } satisfies ToolExecutionOptions);

      return {
        text: '{"status":"approved"}',
        object: {
          status: "approved",
        },
        steps: [
          {
            stepNumber: 0,
            model: {
              provider: "openai",
              modelId: "gpt-4o-mini",
            },
            text: '{"status":"approved"}',
            content: [],
            reasoningText: undefined,
            finishReason: "stop",
            rawFinishReason: "stop",
            toolCalls: [
              {
                type: "tool-call",
                toolCallId: "call_lookup",
                toolName: "lookupInvoice",
                input: toolInput,
              },
            ],
            toolResults: [
              {
                type: "tool-result",
                toolCallId: "call_lookup",
                toolName: "lookupInvoice",
                input: toolInput,
                output: toolOutput,
              },
            ],
            usage: {
              inputTokens: 5,
              inputTokenDetails: {
                noCacheTokens: 5,
                cacheReadTokens: 0,
                cacheWriteTokens: 0,
              },
              outputTokens: 2,
              outputTokenDetails: {
                textTokens: 2,
                reasoningTokens: 0,
              },
              totalTokens: 7,
            },
            response: {
              messages: [],
            },
          },
        ],
        totalUsage: {
          inputTokens: 5,
          inputTokenDetails: {
            noCacheTokens: 5,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
          },
          outputTokens: 2,
          outputTokenDetails: {
            textTokens: 2,
            reasoningTokens: 0,
          },
          totalTokens: 7,
        },
      };
    },
  });

  const firstRun = await replayHarness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(execute).toHaveBeenCalledTimes(1);
  const firstCall = firstAssistantToolCall(firstRun.session);
  expect(firstCall?.metadata?.replay).toMatchObject({
    status: "recorded",
  });

  const recordingPath = (
    firstCall?.metadata?.replay as { recordingPath: string }
  ).recordingPath;
  expect(recordingPath).toMatch(/^\.tmp-ai-sdk-replay-/);
  const recording = JSON.parse(
    readFileSync(join(process.cwd(), recordingPath), "utf8"),
  ) as {
    input: { invoiceId: string };
    output: { invoiceId: string; refundable: boolean };
  };
  expect(recording.input).toEqual({
    invoiceId: "inv_123",
  });
  expect(recording.output).toEqual({
    invoiceId: "inv_123",
    refundable: true,
  });

  execute.mockImplementation(async () => {
    throw new Error("tool should not execute after the recording exists");
  });

  const secondRun = await replayHarness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(execute).toHaveBeenCalledTimes(1);
  const secondCall = firstAssistantToolCall(secondRun.session);
  expect(secondCall?.metadata?.replay).toMatchObject({
    status: "replayed",
  });
});

test("does not opt into replay from tool definitions", async () => {
  replayDir = mkdtempSync(join(process.cwd(), ".tmp-ai-sdk-replay-"));
  vi.stubEnv("VITEST_EVALS_REPLAY_MODE", "auto");
  vi.stubEnv("VITEST_EVALS_REPLAY_DIR", replayDir);

  const execute = vi.fn(async ({ invoiceId }: { invoiceId: string }) => ({
    invoiceId,
    refundable: true,
  }));

  const harness = aiSdkHarness({
    tools: {
      lookupInvoice: {
        replay: true,
        inputSchema: z.object({
          invoiceId: z.string(),
        }),
        execute,
      },
    } as unknown as AiSdkToolset<string>,
    run: async ({ runtime }) => {
      await runtime.tools.lookupInvoice.execute?.(
        {
          invoiceId: "inv_123",
        },
        {
          toolCallId: "call_lookup",
          messages: [],
        } satisfies ToolExecutionOptions,
      );

      return {
        text: '{"status":"approved"}',
      };
    },
  });

  const run = await harness.run(
    "Refund invoice inv_123",
    createHarnessContext({}),
  );

  expect(execute).toHaveBeenCalledTimes(1);
  const call = firstAssistantToolCall(run.session);
  expect(call?.metadata?.replay).toBeUndefined();
});

test("rejects async iterable replay outputs after awaiting execute", async () => {
  replayDir = mkdtempSync(join(process.cwd(), ".tmp-ai-sdk-replay-"));
  vi.stubEnv("VITEST_EVALS_REPLAY_MODE", "auto");
  vi.stubEnv("VITEST_EVALS_REPLAY_DIR", replayDir);

  async function* streamOutput() {
    yield "chunk";
  }

  const replayHarness = aiSdkHarness({
    toolReplay: {
      streamRefund: true,
    },
    tools: {
      streamRefund: {
        inputSchema: z.object({
          invoiceId: z.string(),
        }),
        execute: vi.fn(async () => streamOutput()),
      },
    } as unknown as AiSdkToolset<string>,
    run: async ({ runtime }) => {
      await runtime.tools.streamRefund.execute?.(
        {
          invoiceId: "inv_123",
        },
        {
          toolCallId: "call_stream",
          messages: [],
        } satisfies ToolExecutionOptions,
      );

      return {
        text: '{"status":"approved"}',
      };
    },
  });

  const error = await replayHarness
    .run("Refund invoice inv_123", createHarnessContext({}))
    .catch((caughtError) => caughtError);

  expect(error).toBeInstanceOf(Error);
  expect((error as Error).message).toContain("async iterable");
});

test("errors when strict mode is missing a recording", async () => {
  replayDir = mkdtempSync(join(process.cwd(), ".tmp-ai-sdk-replay-"));
  vi.stubEnv("VITEST_EVALS_REPLAY_MODE", "strict");
  vi.stubEnv("VITEST_EVALS_REPLAY_DIR", replayDir);

  const execute = vi.fn(async ({ invoiceId }: { invoiceId: string }) => ({
    invoiceId,
    refundable: true,
  }));

  const replayHarness = aiSdkHarness({
    toolReplay: {
      lookupInvoice: true,
    },
    tools: {
      lookupInvoice: {
        inputSchema: z.object({
          invoiceId: z.string(),
        }),
        execute,
      },
    } satisfies AiSdkToolset<string>,
    run: async ({ runtime }) => {
      await runtime.tools.lookupInvoice.execute?.(
        {
          invoiceId: "inv_123",
        },
        {
          toolCallId: "call_lookup",
          messages: [],
        } satisfies ToolExecutionOptions,
      );

      return {
        text: '{"status":"approved"}',
      };
    },
  });

  const error = await replayHarness
    .run("Refund invoice inv_123", createHarnessContext({}))
    .catch((caughtError) => caughtError);

  expect(execute).not.toHaveBeenCalled();
  expect(error).toBeInstanceOf(Error);
  expect((error as Error).message).toContain(
    "Missing replay recording for lookupInvoice",
  );
});
