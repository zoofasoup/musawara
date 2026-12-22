// The agent of the number picked in the top bar, stored on the platform (D1). Step 1: mode, switches and the assistant's chats.
import { api, useApi } from "../../../lib/api";
import { useAccountId } from "../crmApi";
import type { Flow } from "../../../../shared/aiFlow";

export type AiMode = "off" | "testing" | "live";
export type AiAgent = { id: number; channel: string; name: string; mode: AiMode; settings: Record<string, boolean> };
export type AiChatRow = { id: number; title: string; created_at: string };
export type AiChatMessage = { id: number; who: "you" | "ai"; body: string; created_at: string };

export function useAiAgent() {
  const account = useAccountId();
  const q = useApi<AiAgent>(account ? `/ai/agent?account=${account}` : null, { key: String(account) });
  const call = <T = any>(method: string, sub: string, body?: unknown) =>
    api<T>(`/ai${sub}${sub.includes("?") ? "&" : "?"}account=${account}`, { method, ...(body !== undefined ? { body } : {}) });
  return { account, ...q, call };
}

/** The agent's steps, rules and tools. `save` sends the whole flow; the screen shows the result at once and reloads. */
export function useAiFlow() {
  const agent = useAiAgent();
  const q = useApi<Flow>(agent.account ? `/ai/flow?account=${agent.account}` : null, { key: String(agent.account) });
  const save = async (flow: Flow) => { await agent.call("PUT", "/flow", flow); q.reload(); };
  const applyTemplate = async (id: string) => { await agent.call("POST", "/flow/template", { id }); q.reload(); };
  const templates = useApi<{ templates: { id: string; name: string; about: string; steps: number }[] }>(agent.account ? `/ai/templates?account=${agent.account}` : null, { key: String(agent.account) });
  return { flow: q.data, error: q.error, save, applyTemplate, templates: templates.data?.templates ?? [] };
}
