/**
 * The app's entry points for the Sandy assistant (signatures in contracts.ts), using the
 * provider configured on the server (lib/ai/registry.ts). With no API key the assistant
 * answers "not connected yet"; it never fakes output.
 *
 * For tests or another provider, use `createAssistant(provider)` from ./team.
 */
import "server-only";
import { getProvider } from "@/lib/ai/registry";
import type { ApproveStep, RunAssistantTurn } from "./contracts";
import { approveStep as approve, createAssistant } from "./team";

export { createAssistant };

export const runAssistantTurn: RunAssistantTurn = (store, input) => createAssistant(getProvider()).runAssistantTurn(store, input);

export const approveStep: ApproveStep = approve;
