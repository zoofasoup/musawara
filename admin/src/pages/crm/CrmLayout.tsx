import { NavLink, useLocation, useSearchParams } from "react-router-dom";
import { useT } from "../../context/LangContext";
import { useCallback, useEffect, useMemo, type ReactNode } from "react";
import { setAccountId, useAccountId } from "./crmApi";
import { AccountsContext, type Account, type Client } from "./accounts";
import { AccountSwitcher } from "./AccountSwitcher";
import { GatewayNotice } from "./inbox/GatewayNotice";
import { useLive } from "./inbox/util";
import { useApi } from "../../lib/api";
import { Empty } from "../../components/kit";
import { PillNav, pillTabCls } from "../../components/PillNav";
import { Skeleton } from "../../components/ui";
import { Link } from "react-router-dom";
import { FileText, Inbox, Kanban, ListChecks, Megaphone, Settings2, Smartphone, Users } from "@/lib/icons";
import { useCan } from "../../lib/can";
import { useClientScope } from "../../context/ClientScope";
import { CRM_ONLY } from "../../lib/product";
import { useAppLock } from "../../lib/appLock";
import { useTaskSummary } from "./pipeline/api";
import { loadGateway } from "./data/shared";

const TABS = [
  { to: "/crm/inbox", label: "Inbox", Icon: Inbox },
  { to: "/crm/pipeline", label: "Pipeline", Icon: Kanban },
  { to: "/crm/tasks", label: "Follow-ups", Icon: ListChecks },
  { to: "/crm/contacts", label: "Contacts", Icon: Users },
  { to: "/crm/broadcasts", label: "Broadcasts", Icon: Megaphone },
];

// Five menu items plus Settings, which holds Templates and Numbers as its own tabs (each its own route, so both old addresses stay alive).
const SETTINGS_TABS = [
  { to: "/crm/templates", label: "Templates", Icon: FileText, ownerOnly: false },
  { to: "/crm/connection", label: "Numbers", Icon: Smartphone, ownerOnly: true },
];

/** Shared frame for every CRM page: the number switcher, the section tabs, then the page. */
export function CrmLayout({ children }: { children: ReactNode }) {
  useAppLock();
  const tr = useT();
  const stored = useAccountId();
  const owner = useCan()("settings");
  const due = useTaskSummary();
  const dueCount = (due.data?.overdue ?? 0) + (due.data?.due_today ?? 0); // adding, linking and unlinking numbers is Owner work; everyone else only sees the numbers of their own clients
  const [params, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const list = useLive<Account[]>("/accounts", 15000);
  const clients = useApi<{ clients: Client[] }>("/admin/clients"); // brand names; optional, the switcher works without them
  const accounts = list.data ?? [];
  const { clientId } = useClientScope();

  // The remembered number may have been deleted: fall back to the gateway default.
  const valid = stored !== null && accounts.some((a) => a.id === stored);
  const fallback = (accounts.find((a) => a.is_default) ?? accounts[0])?.id ?? null;
  const selectedId = valid ? stored : fallback;
  // Once a number is picked, fetch the other CRM screens and the contact list in the background, so the first switch to a tab is quick.
  useEffect(() => {
    if (selectedId === null || selectedId === undefined) return;
    const t = setTimeout(() => {
      for (const load of [() => import("./CrmInbox"), () => import("./pipeline/CrmPipeline"), () => import("./CrmTasks"), () => import("./CrmContacts"), () => import("./CrmTemplates"), () => import("./CrmCampaigns")]) void load().catch(() => {});
      void loadGateway("/contacts?lite=1").catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [selectedId]);

  useEffect(() => {
    if (list.data && list.data.length && !valid && fallback !== null) setAccountId(fallback);
  }, [list.data, valid, fallback]);

  // The client picker in the top bar is the way to choose a number: picking a client moves the CRM to that client's number
  // (its default one, or the first). "All clients" leaves the current number alone.
  const ofClient = clientId == null ? accounts : accounts.filter((a) => Number(a.client_id) === clientId);
  useEffect(() => {
    if (clientId == null || !ofClient.length || ofClient.some((a) => a.id === selectedId)) return;
    setAccountId((ofClient.find((a) => a.is_default) ?? ofClient[0]).id);
  }, [clientId, ofClient.map((a) => a.id).join(","), selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const select = useCallback(
    (id: number) => {
      setAccountId(id);
      if (params.has("c")) {
        const next = new URLSearchParams(params);
        next.delete("c"); // the open conversation belongs to the previous number
        setParams(next, { replace: true });
      }
    },
    [params, setParams]
  );

  const ctx = useMemo(
    () => ({ accounts, clients: clients.data?.clients ?? [], reload: () => void list.reload(), selectedId, select }),
    [accounts, clients.data, list.reload, selectedId, select]
  );

  const onNumbers = pathname.startsWith("/crm/connection");
  const settingsTabs = SETTINGS_TABS.filter((t) => owner || !t.ownerOnly);
  const onSettings = SETTINGS_TABS.some((t) => pathname.startsWith(t.to));
  // Pages bring their own title (PageHeader). While one cannot render (gateway down, loading, no number yet) this names the section instead, so a page never has no h1.
  const section = [...TABS, ...SETTINGS_TABS].find((t) => pathname.startsWith(t.to));
  const stand = <h1 className="sr-only">{tr(section?.label ?? "CRM")}</h1>;
  let body: ReactNode;
  if (!list.loaded) {
    body = (
      <div className="space-y-3">
        {stand}
        <Skeleton className="h-11 w-full max-w-md" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (!list.data) {
    // Accounts could not be listed (gateway down or not set up): say so, with a retry, instead of a page that asks to pick a number.
    body = <>{stand}<GatewayNotice error={list.error} onRetry={list.reload} /></>;
  } else if (accounts.length === 0 && !onNumbers) {
    body = (
      <>{stand}<Empty
        icon="users"
        title="No WhatsApp number yet"
        hint={owner ? "Add a number and scan its QR code before using the inbox, contacts or broadcasts." : CRM_ONLY ? "No WhatsApp number is available to you yet. Please tell an Owner." : "None of your clients has a WhatsApp number yet. Ask an Owner to link one."}
        action={
          !owner ? undefined : <Link to="/crm/connection" className="inline-flex min-h-11 md:min-h-8 items-center rounded-lg bg-musawara px-4 text-xs font-medium text-on-accent">
            Add a number
          </Link>
        }
      /></>
    );
  } else if (!valid && accounts.length) {
    body = <>{stand}<Skeleton className="h-64 w-full" /></>; // one render while the selection is corrected
  } else {
    // Keyed by account: switching remounts the page, so nothing from the other number lingers.
    body = <div key={selectedId ?? "none"} className="h-full">{children}</div>;
  }

  return (
    <AccountsContext.Provider value={ctx}>
      <div className="flex h-full min-h-0 flex-col gap-3">
        {/* the parts of the CRM are in the sidebar on a desktop screen; here only the number switcher stays (phones keep the tabs under it) */}
        <div className="flex shrink-0 flex-col gap-3 md:flex-row md:items-center md:justify-start">
        {list.data && ofClient.length > 1 && !pathname.startsWith("/crm/ai") && <div className="min-w-0 md:order-2"><AccountSwitcher /></div>}
        <PillNav label="CRM" className="min-w-0 md:order-1 md:hidden">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} className={({ isActive }) => pillTabCls(isActive)}>
              <t.Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
              {tr(t.label)}
              {t.to === "/crm/tasks" && dueCount > 0 && <span className="ml-1 rounded-full bg-crit px-1 text-xs font-semibold text-on-tone">{dueCount}</span>}
            </NavLink>
          ))}
          <NavLink to={settingsTabs[0].to} className={() => pillTabCls(onSettings)}>
            <Settings2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
            {tr("Configuration")}
          </NavLink>
        </PillNav>
        </div>
        {onSettings && settingsTabs.length > 1 && (
          <PillNav label={tr("Configuration")} pinned={false} className="shrink-0 self-start md:hidden">
            {settingsTabs.map((t) => (
              <NavLink key={t.to} to={t.to} className={({ isActive }) => pillTabCls(isActive)}>
                <t.Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                {tr(t.label)}
              </NavLink>
            ))}
          </PillNav>
        )}
        {/* only this area scrolls (long lists); the inbox fills it and scrolls inside its own panes */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{body}</div>
      </div>
    </AccountsContext.Provider>
  );
}
