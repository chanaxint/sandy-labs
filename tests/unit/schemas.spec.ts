import { expect, test } from "@playwright/test";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { zodTextFormat } from "openai/helpers/zod";
import { RouteSchema } from "@/lib/agents/router";
import { ProposalSchema } from "@/lib/agents/specialists";

// The agents' zod schemas must convert to the JSON schemas both SDKs send for structured
// outputs (offline: no request is made).
test("route and proposal schemas convert for Claude and OpenAI structured outputs", () => {
  for (const schema of [RouteSchema, ProposalSchema]) {
    const claude = betaZodOutputFormat(schema);
    expect(claude.type).toBe("json_schema");
    expect(claude.schema).toBeTruthy();
    const openai = zodTextFormat(schema, "x");
    expect(openai.type).toBe("json_schema");
    expect(openai.schema).toBeTruthy();
  }
  const parsed = betaZodOutputFormat(RouteSchema).parse(JSON.stringify({ intent: "answer", serviceId: null, goal: null, reply: "ok" }));
  expect(parsed.intent).toBe("answer");
});
