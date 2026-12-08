/**
 * The app's entry points for the Sandy assistant (signatures in contracts.ts), using the
 * provider configured on the server (lib/ai/registry.ts). With no API key, or a model whose
 * price isn't verified or owner-confirmed, the assistant answers "not connected yet"; it
 * never fakes output.
 *
 * For tests or another provider, use `createAssistant(provider)` from ./team.
 */
import "server-only";
import { getProvider } from "@/lib/ai/registry";
import type { ApproveStep, RetryTask, RunAssistantTurn } from "./contracts";
import { approveStep as approve, createAssistant } from "./team";

export { createAssistant };

export const runAssistantTurn: RunAssistantTurn = (store, input) => createAssistant(getProvider()).runAssistantTurn(store, input);

export const retryTask: RetryTask = (store, input) => createAssistant(getProvider()).retryTask(store, input);

export const approveStep: ApproveStep = approve;
