// The agent of the number picked in the top bar, stored on the platform (D1). Step 1: mode, switches and the assistant's chats.
import { api, useApi } from "../../../lib/api";
import { useAccountId } from "../crmApi";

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
