// Frame around every page of one client: one frozen bar with the client's menu at the left and the client (with its last
// sync) at the right, like the CRM. It stays on screen while the page scrolls.
// The bar has six fixed tabs (Overview, Ads, Sales, Content, Approvals, Brand) and "More" for the report and setup.
// Brand holds the guide and the files. Sales holds every source (CS sheet, Jubelio, Shopee) behind one switch.
// Pages inside it render underneath and keep their own content only.

import { Suspense, useEffect, useRef, useState } from "react";
import { TONE } from "../lib/tone";
import { NavLink, Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { useApi } from "../lib/api";
import { fmtDateTime } from "../lib/format";
import { useAuth } from "../context/AuthContext";
import { ClientScopeOverride } from "../context/ClientScope";
import { ClientSwitcher } from "./ClientSwitcher";
import type { Alert } from "./AlertFeed";
import { CardSkeleton } from "./ui";
import { Icon, type IconName } from "./icons";
import { useT } from "../context/LangContext";
import { useCan } from "../lib/can";
import { PillNav, pillTabCls } from "./PillNav";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

type Meta = {
  client: { id: number; name: string; logo_url: string | null; brand_color: string };
  accounts: Array<{ last_sync: string | null }>;
};
type Tab = { to: string; label: string; icon?: IconName; end?: boolean; badge?: number; tone?: "crit" | "accent" };

function Badge({ tab }: { tab: Tab }) {
  if (!tab.badge) return null;
  return <span className={`tnum rounded-full px-1 text-xs font-semibold ${tab.tone === "crit" ? TONE.crit.soft : TONE.accent.soft}`}>{tab.badge}</span>;
}

export function ClientFrame() {
  const tr = useT();
  const clientId = Number(useParams().id);
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const admin = user?.role === "admin";
  const can = useCan();
  // Each call is made only when this role may use it; the Worker would refuse it otherwise.
  const meta = useApi<Meta>(`/clients/${clientId}/meta`);
  const alerts = useApi<{ alerts: Alert[] }>(!admin || can("ads") ? `/clients/${clientId}/alerts` : null);
  const pending = useApi<{ requests: unknown[] }>(user?.role === "client" ? `/approvals/${clientId}/requests?status=pending` : null);
  const open = alerts.data?.alerts.filter((a) => !a.acknowledged).length ?? 0;
  const base = `/c/${clientId}`;
  const approvals: Tab = { to: `${base}/approvals`, label: "Approvals", icon: "checkCircle", badge: pending.data?.requests.length, tone: "accent" };
  // Six fixed tabs (audit 2026-12-12, 3a), the same for every client, so a tab never moves: Overview, Ads, Sales, Content,
  // Approvals, Brand. A role sees the ones it can open. Content opens the Instagram connect step until an account is tracked.
  const tabs: Tab[] = [
    ...(can("ads") ? [{ to: base, label: "Overview", icon: "chart" as const, end: true }, { to: `${base}/creatives`, label: "Ads", icon: "image" as const, badge: open, tone: "crit" as const }] : []),
    ...(can("sales") ? [{ to: `${base}/sales`, label: "Sales", icon: "spend" as const }] : []),
    ...(can("content") ? [{ to: `${base}/organic`, label: "Content", icon: "camera" as const }] : []),
    ...(can("approvals") ? [approvals] : []),
    { to: `${base}/brand`, label: "Brand", icon: "building" },
  ];
  // Everything else under "More": the report and Setup (connections + onboarding). Brand files are the Files tab of
  // Brand (audit PR 12); Jubelio and Shopee orders are views of the Sales tab (audit PR 8).
  const more: Tab[] = [
    ...(can("ads") ? [{ to: `${base}/report`, label: "Report" }] : []),
    ...(can("settings") ? [{ to: `${base}/setup`, label: "Setup" }] : []),
  ];
  const moreOn = more.find((t) => pathname === t.to || pathname.startsWith(t.to + "/"));

  // Client logins already have their own top menu (Layout), so for them this frame is only the scope.
  const lastSync = meta.data?.accounts.map((a) => a.last_sync).filter(Boolean).sort().at(-1) ?? null;
  const accent = meta.data?.client.brand_color ?? "var(--accent)";

  // The bar gets a backing only once the page has scrolled under it, so at the top it looks like the CRM's.
  const top = useRef<HTMLDivElement>(null);
  const [frozen, setFrozen] = useState(false);
  useEffect(() => {
    if (!top.current) return;
    const io = new IntersectionObserver(([e]) => setFrozen(!e.isIntersecting));
    io.observe(top.current);
    return () => io.disconnect();
  }, [admin]);

  if (!admin) {
    return (
      <ClientScopeOverride clientId={clientId}>
        <Suspense fallback={<CardSkeleton lines={4} />}>
          <Outlet />
        </Suspense>
      </ClientScopeOverride>
    );
  }

  return (
    <ClientScopeOverride clientId={clientId}>
      <div style={{ ["--accent" as any]: accent }}>
        <div ref={top} aria-hidden className="h-px -mt-px" />
        {/* The overview has no title of its own, so the client name is its h1; every other tab brings its own (PageHeader). */}
        {meta.data && (pathname.replace(/\/$/, "") === `/c/${clientId}` ? <h1 className="sr-only">{meta.data.client.name}</h1> : <span className="sr-only">{meta.data.client.name}</span>)}
        {/* tablet and up: the client's pages are the sub menu of Overview in the sidebar, so this bar is for phones only */}
        <div className={`md:hidden sticky top-[3.75rem] z-20 -mx-4 -mt-3 mb-2 flex items-center gap-3 px-4 py-3 transition-[background-color,box-shadow] duration-200 print:static ${frozen ? "bg-bg/85 shadow-[0_8px_20px_-14px_rgba(24,24,24,0.35)] backdrop-blur-xl md:rounded-b-2xl" : ""}`}>
          <PillNav label="Client menu" pinned={false} className="min-w-0 flex-1">
            {tabs.map((t) => (
              <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => pillTabCls(isActive)}>
                {t.icon && <Icon name={t.icon} className="hidden h-4 w-4 sm:block" />}
                {tr(t.label)}
                <Badge tab={t} />
              </NavLink>
            ))}
            {more.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger className={pillTabCls(!!moreOn)} data-active={!!moreOn} aria-label={tr(moreOn ? moreOn.label : "More")}>
                  {tr(moreOn ? moreOn.label : "More")}
                  <Icon name="chevronDown" className="h-3.5 w-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {more.map((t) => (
                    <DropdownMenuItem key={t.to} onClick={() => navigate(t.to)} className={pathname === t.to ? "font-medium" : ""}>
                      {tr(t.label)}
                      <span className="ml-auto"><Badge tab={t} /></span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </PillNav>
          {meta.data ? (
            <>
              {/* tablet and up: the client picker is in the top bar; on a phone the top bar is the slim header, so it stays here */}
              <div className="md:hidden">
                <ClientSwitcher
                  current={{ ...meta.data.client, brand_color: accent }}
                  subtitle={`${lastSync ? `${tr("Updated")} ${fmtDateTime(lastSync)}` : tr("Not synced yet")} · ${meta.data.accounts.length} ${tr(meta.data.accounts.length === 1 ? "account" : "accounts")}`}
                />
              </div>
            </>
          ) : (
            <div className="h-11 w-14 shrink-0 rounded-2xl skeleton md:hidden" />
          )}
        </div>

        {/* its own boundary: a page that is still loading must not take the header and menu bar down with it */}
        <div key={pathname} className="swap-in">
          <Suspense fallback={<CardSkeleton lines={4} />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </ClientScopeOverride>
  );
}
