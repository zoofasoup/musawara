// The team's "which client am I looking at" choice, shared by every page and kept across visits.
// null means all clients. Pages that need exactly one client use `clientId ?? first client`.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { useAuth } from "./AuthContext";

export type ScopeClient = { id: number; name: string };
type Scope = {
  clients: ScopeClient[];
  loading: boolean;
  /** Why the client list could not be loaded, if it could not. */
  error?: string;
  reload?: () => void;
  /** The chosen client, or null for all clients. */
  clientId: number | null;
  setClientId: (id: number | null) => void;
  /** The chosen client, or the first one when "all" is chosen. For pages that work on a single client. */
  singleId: number | null;
};

const KEY = "ma_client_scope";
const Ctx = createContext<Scope>({ clients: [], loading: false, clientId: null, setClientId: () => {}, singleId: null });
export const useClientScope = () => useContext(Ctx);

function stored(): number | null {
  try {
    const n = Number(localStorage.getItem(KEY));
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function ClientScopeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [clients, setClients] = useState<ScopeClient[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [tick, setTick] = useState(0);
  const [clientId, setId] = useState<number | null>(stored);

  useEffect(() => {
    if (!isAdmin) {
      setClients([]);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(undefined);
    api<{ clients: ScopeClient[] }>("/admin/clients")
      .then((d) => alive && setClients(d.clients))
      .catch((e: any) => alive && setError(e?.message || "Could not load clients"))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [isAdmin, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  // A saved choice for a client that no longer exists falls back to "all".
  const valid = clientId !== null && (loading || clients.length === 0 || clients.some((c) => c.id === clientId)) ? clientId : null;

  const setClientId = useCallback((id: number | null) => {
    setId(id);
    try {
      if (id === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, String(id));
    } catch {
      /* storage can be blocked; the choice then lasts for this visit only */
    }
  }, []);

  const value = useMemo<Scope>(
    () => ({ clients, loading, error, reload, clientId: valid, setClientId, singleId: valid ?? clients[0]?.id ?? null }),
    [clients, loading, error, reload, valid, setClientId]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Inside a client's own pages the client is the route's, whatever the team last picked as a filter elsewhere. */
export function ClientScopeOverride({ clientId, children }: { clientId: number; children: ReactNode }) {
  const parent = useClientScope();
  const value = useMemo<Scope>(() => ({ ...parent, clientId, singleId: clientId }), [parent, clientId]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
