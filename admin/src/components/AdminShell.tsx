// The team's app frame: a grouped sidebar on desktop, a short tab bar with a "More" sheet on phones, and the
// client switcher that scopes every page. Clients get a different, simpler frame (see Layout).
import { CommandMenu } from "./CommandMenu";
import { TopBar, type Crumb } from "./TopBar";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useApi } from "../lib/api";
import { Icon, type IconName } from "./icons";
import { Wordmark } from "./Layout";
import { Avatar } from "./Avatar";
import { Sheet } from "./kit";
import { glassCls } from "../lib/glass";
import { useT } from "../context/LangContext";
import { LangSwitch } from "./LangSwitch";
import { ProgressiveBlur } from "./ProgressiveBlur";
import { ClientSwitcher } from "./ClientSwitcher";
import { featureForPath, type StaffRole } from "../../shared/permissions";
import { userCan, useCan } from "../lib/can";
import { useClientScope } from "../context/ClientScope";
import { SETTINGS_PARTS } from "../lib/settingsParts";
import { CRM_ONLY, PRODUCT_NAME } from "../lib/product";
import { useTaskSummary } from "../pages/crm/pipeline/api";

type Item = { to: string; label: string; icon: IconName; end?: boolean; also?: string[]; not?: string[] };
/** The menu (audit 2026-12-12, 3a): eight places in four groups of at most three. Labels are English keys; lib/i18n.ts gives the Indonesian. */
const HOME: Item = { to: "/", label: "Home", icon: "home", end: true };
const TASKS: Item = { to: "/today", label: "My tasks", icon: "check", also: ["/board"] };
const CLIENTS: Item = { to: "/clients", label: "Client", icon: "building", also: ["/c"] };
const CONTENT: Item = { to: "/planning", label: "Content", icon: "clock" };
const APPROVALS: Item = { to: "/approvals", label: "Approvals", icon: "checkCircle" };
const PROJECTS: Item = { to: "/projects", label: "Projects", icon: "chart" };
const CRM: Item = { to: "/crm", label: "CRM", icon: "users", not: ["/crm/ai"] };
const AI: Item = { to: "/crm/ai", label: "AI", icon: "database" };
const INPUT: Item = { to: "/input", label: "Data input", icon: "spend" };
/** An item with parts is a dropdown, not a link of its own: opening it lists its parts under a thin line, and only the parts are pages. Closed sidebar: the icon opens the first part. */
type Part = { to: string; label: string; ownerOnly?: boolean; badge?: "due"; end?: boolean };
const PARTS: Record<string, Part[]> = {
  "/crm": [
    { to: "/crm/inbox", label: "Inbox" },
    { to: "/crm/pipeline", label: "Pipeline" },
    { to: "/crm/tasks", label: "Follow-ups", badge: "due" },
    { to: "/crm/contacts", label: "Contacts" },
    { to: "/crm/broadcasts", label: "Broadcasts" },
    { to: "/crm/templates", label: "Templates" },
    { to: "/crm/connection", label: "Numbers", ownerOnly: true },
  ],
  "/crm/ai": [
    { to: "/crm/ai/assistant", label: "Assistant" },
    { to: "/crm/ai/agents", label: "Agents" },
    { to: "/crm/ai/inbox", label: "Review" },
    { to: "/crm/ai/knowledge", label: "Knowledge base" },
    { to: "/crm/ai/report", label: "AI report" },
    { to: "/crm/ai/settings", label: "AI settings" },
  ],
  ...(CRM_ONLY ? {} : { "/settings": SETTINGS_PARTS.map((p) => ({ to: `/settings/${p.key}`, label: p.label })) }),
};

const GROUPS: { label: string; items: Item[] }[] = [
  { label: "Work", items: [HOME, TASKS, CLIENTS] },
  { label: "Production", items: [CONTENT, APPROVALS, PROJECTS] },
  { label: "Selling", items: [CRM, AI] },
  { label: "Data", items: [INPUT] },
];
const SETTINGS: Item = { to: "/settings", label: "Configuration", icon: "sliders" };
/** Phone tabs per role: the four places that role uses all day, in order. Anything the role cannot open is skipped and
 *  the rest of the menu fills up to four; everything else is in the menu at the top right. */
const PHONE_BY_ROLE: Record<StaffRole, Item[]> = {
  owner: [HOME, CLIENTS, TASKS, CRM],
  ads: [HOME, CLIENTS, TASKS, INPUT],
  content: [TASKS, CONTENT, APPROVALS, CLIENTS],
  crm: [CRM, TASKS, CLIENTS],
};
const onItem = (i: Item, pathname: string) =>
  i.to === "/" ? pathname === "/" : !(i.not ?? []).some((to) => pathname === to || pathname.startsWith(to + "/")) && [i.to, ...(i.also ?? [])].some((to) => pathname === to || pathname.startsWith(to + "/"));

/** Only what this person's role can open: the sidebar, the phone tabs and the menu never show a door that is locked. */
function useNav() {
  const { user } = useAuth();
  return useMemo(() => {
    const open = (i: Item) => {
      if (CRM_ONLY && i !== SETTINGS && !i.to.startsWith("/crm")) return false;
      const f = featureForPath(i.to);
      return f === null || userCan(user, f);
    };
    const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter(open) })).filter((g) => g.items.length);
    const first = (user?.staff_role ? PHONE_BY_ROLE[user.staff_role] : []).filter(open);
    const rest = groups.flatMap((g) => g.items).filter((i) => !first.includes(i));
    return { groups, tabs: [...first, ...rest].slice(0, 4), settings: userCan(user, "settings") };
  }, [user]);
}

const linkCls = (active: boolean) =>
  `flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm transition-colors md:min-h-8 ${
    active ? "bg-ink/[0.07] font-medium text-ink" : "text-ink2 hover:bg-ink/[0.04] hover:text-ink"
  }`;

/** Collapsed sidebar: each item is a 32px square (icon in the same place as when open); open: the full-width row. Width, margin and padding ease together. */
const squareCls = (collapsed: boolean) =>
  `md:transition-[background-color,color,max-width,margin,padding] md:duration-300 md:ease-[var(--ease-out)] ${collapsed ? "md:ml-1 md:max-w-8 md:px-2" : "md:max-w-[13rem]"}`;

/** Labels stay mounted and fade (with a touch of blur) instead of popping in and out: out first and quickly, in a beat after the width
 *  has started to open, so text never gets squeezed by a moving edge. Transitions retarget from the live value, so a second click mid-way is fine. */
const fade = (hide: boolean) =>
  `transition-[opacity,filter] ease-[var(--ease-out)] ${hide ? "pointer-events-none opacity-0 blur-[4px] duration-100" : "opacity-100 blur-0 delay-100 duration-200"}`;

/** Name of the current area, for the slim phone top bar. */
const PAGE_TITLE = (pathname: string) => {
  const hit = GROUPS.flatMap((g) => g.items).find((i) => onItem(i, pathname));
  return hit?.label ?? (pathname.startsWith("/settings") ? "Configuration" : pathname.startsWith("/profile") ? "My account" : "");
};

/** What the menu says when the pointer or focus rests on an item of the narrow sidebar: just its name, beside it, nothing moves. */
type Tip = { show: (label: string, el: HTMLElement) => void; hide: () => void };
const tipProps = (tip: Tip | undefined, label: string) =>
  tip ? { onMouseEnter: (e: React.SyntheticEvent<HTMLElement>) => tip.show(label, e.currentTarget), onFocus: (e: React.SyntheticEvent<HTMLElement>) => tip.show(label, e.currentTarget), onMouseLeave: tip.hide, onBlur: tip.hide } : {};

/** One row above every group, the same height open and collapsed: the group's name when open, a short line when collapsed,
 *  so no item ever changes place and the name and the line are never both there. */
function GroupRow({ label, collapsed }: { label: string; collapsed: boolean }) {
  const t = useT();
  return (
    <div className="flex h-7 items-center px-3">
      <span className="relative flex h-full w-full items-center">
        <p aria-hidden={collapsed} className={`whitespace-nowrap text-xs text-muted ${fade(collapsed)}`}>{t(label)}</p>
        <span aria-hidden="true" className={`absolute left-1/2 top-1/2 h-px w-5 -translate-x-1/2 bg-ink/15 transition-opacity ease-[var(--ease-out)] ${collapsed ? "opacity-100 delay-100 duration-200" : "opacity-0 duration-100"}`} />
      </span>
    </div>
  );
}

/** Follow-ups that are late or due today, shown next to the part. */
function DueBadge() {
  const due = useTaskSummary();
  const n = (due.data?.overdue ?? 0) + (due.data?.due_today ?? 0);
  return n > 0 ? <span className="ml-auto rounded-full bg-crit px-1 text-xs font-semibold text-on-tone">{n}</span> : null;
}

function GroupItem({ item, parts, collapsed, tip, onNavigate }: { item: Item; parts: Part[]; collapsed: boolean; tip?: Tip; onNavigate?: () => void }) {
  const t = useT();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const owner = userCan(user, "settings");
  const shown = parts.filter((p) => !p.ownerOnly || owner);
  const active = onItem(item, pathname);
  const [open, setOpen] = useState(active);
  useEffect(() => { if (active) setOpen(true); }, [active]);
  const [fly, setFly] = useState<{ top: number; left: number } | null>(null);
  const closing = useRef<number>(0);
  const keepOpen = () => window.clearTimeout(closing.current);
  const leave = () => { keepOpen(); closing.current = window.setTimeout(() => setFly(null), 160); };
  useEffect(() => () => window.clearTimeout(closing.current), []);
  if (collapsed) {
    // Closed sidebar: resting on the icon lists its parts in a small card beside it, so one can pick a part without opening the sidebar.
    // The icon itself still goes to the first part. The card closes shortly after the pointer leaves both.
    const show = (el: HTMLElement) => { keepOpen(); tip?.hide(); const r = el.getBoundingClientRect(); setFly({ top: Math.max(8, Math.min(r.top, window.innerHeight - (shown.length * 32 + 48))), left: r.right + 8 }); };
    return (
      <>
        <NavLink to={shown[0].to} onClick={() => { setFly(null); tip?.hide(); onNavigate?.(); }} aria-label={t(item.label)} aria-haspopup="menu" aria-expanded={!!fly}
          onMouseEnter={(e) => show(e.currentTarget)} onMouseLeave={leave} onFocus={(e) => show(e.currentTarget)} onBlur={leave}
          className={`${linkCls(active)} ${squareCls(true)}`}>
          <Icon name={item.icon} className="h-4 w-4 shrink-0" />
          <span aria-hidden className={fade(true)}>{t(item.label)}</span>
        </NavLink>
        {fly && createPortal(
          <div role="menu" aria-label={t(item.label)} onMouseEnter={keepOpen} onMouseLeave={leave}
            style={{ top: fly.top, left: fly.left }} className="pop-in fixed z-50 w-48 origin-top-left rounded-2xl border border-border bg-popover p-1 shadow-[var(--shadow-panel)]">
            <p className="px-3 py-1 text-xs font-medium text-muted">{t(item.label)}</p>
            {shown.map((p) => (
              <NavLink key={p.to} to={p.to} end={p.end} role="menuitem" onClick={() => { setFly(null); onNavigate?.(); }}
                className={({ isActive }) => `flex min-h-8 items-center gap-2 rounded-xl px-3 text-sm transition-colors ${isActive ? "bg-ink/[0.07] font-medium text-ink" : "text-ink2 hover:bg-ink/[0.04] hover:text-ink"}`}>
                {t(p.label)}
                {p.badge === "due" && <DueBadge />}
              </NavLink>
            ))}
          </div>, document.body)}
      </>
    );
  }
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`${linkCls(false)} w-full ${squareCls(false)} ${active ? "font-medium text-ink" : ""}`}>
        <Icon name={item.icon} className="h-4 w-4 shrink-0" />
        <span className="flex-1 text-left">{t(item.label)}</span>
        <Icon name="chevronDown" className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${open ? "" : "-rotate-90"}`} />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-200 ease-[var(--ease-out)] ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden" inert={!open}>
          <div className="my-0.5 ml-5 space-y-0.5 border-l border-ink/10 pl-2">
            {shown.map((p) => (
              <NavLink key={p.to} to={p.to} end={p.end} onClick={onNavigate} className={({ isActive }) => `flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm transition-colors md:min-h-8 ${isActive ? "bg-ink/[0.07] font-medium text-ink" : "text-ink2 hover:bg-ink/[0.04] hover:text-ink"}`}>
                {t(p.label)}
                {p.badge === "due" && <DueBadge />}
              </NavLink>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Client's parts: the chosen client's own pages (the old client tabs). The picker in the top bar chooses which client; with "all clients" it is the first one, like every page that works on a single client. */
function useClientParts(): Part[] | null {
  const { pathname } = useLocation();
  const can = useCan();
  const { singleId: scoped } = useClientScope();
  const id = Number(/^\/c\/(\d+)(\/|$)/.exec(pathname)?.[1]) || scoped;
  if (!id) return null;
  const base = `/c/${id}`;
  return [
    ...(can("ads") ? [{ to: base, label: "Overview", end: true }, { to: `${base}/creatives`, label: "Ads" }] : []),
    ...(can("sales") ? [{ to: `${base}/sales`, label: "Sales" }] : []),
    ...(can("content") ? [{ to: `${base}/organic`, label: "Organic" }] : []),
    ...(can("ads") ? [{ to: `${base}/automations`, label: "Automations" }] : []),
    ...(can("approvals") ? [{ to: `${base}/approvals`, label: "Client approvals" }] : []),
    { to: `${base}/brand`, label: "Brand" },
  ];
}

function NavGroups({ onNavigate, collapsed = false, tip }: { onNavigate?: () => void; collapsed?: boolean; tip?: Tip }) {
  const t = useT();
  const { pathname } = useLocation();
  const { groups } = useNav();
  const clientParts = useClientParts();
  const partsOf = (to: string) => (to === "/clients" ? clientParts : PARTS[to]);
  return (
    <>
      {groups.map((g) => (
        <div key={g.label}>
          <GroupRow label={g.label} collapsed={collapsed} />
          <div className="space-y-0.5">
            {g.items.map((i) => partsOf(i.to) ? <GroupItem key={i.to} item={i} parts={partsOf(i.to)!} collapsed={collapsed} tip={tip} onNavigate={onNavigate} /> : (
              <NavLink key={i.to} to={i.to} end={i.end} onClick={() => { tip?.hide(); onNavigate?.(); }} aria-label={collapsed ? t(i.label) : undefined} {...tipProps(collapsed ? tip : undefined, t(i.label))} className={() => `${linkCls(onItem(i, pathname))} ${squareCls(collapsed)}`}>
                <Icon name={i.icon} className="h-4 w-4 shrink-0" />
                <span aria-hidden={collapsed} className={fade(collapsed)}>{t(i.label)}</span>
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

/** "Work › Planning": where you are, the left of the top bar. Inside a client it ends with the client's name. */
function useCrumbs(pathname: string, clientName?: string): Crumb[] {
  const { groups } = useNav();
  const hit = groups.flatMap((g) => g.items.map((i) => ({ group: g, item: i }))).find(({ item }) => onItem(item, pathname));
  // every step back is a link: the group goes to its first page, the area to its own page, the client is where you are
  let crumbs: Crumb[] = [];
  if (hit) {
    const part = PARTS[hit.item.to]?.find((p) => pathname === p.to || pathname.startsWith(p.to + "/"));
    crumbs = [{ label: hit.group.label, to: hit.group.items[0].to }, { label: hit.item.label, to: part ? undefined : hit.item.to }];
    if (part) crumbs = [crumbs[0], { label: hit.item.label, to: PARTS[hit.item.to][0].to }, { label: part.label }];
  } else if (pathname.startsWith("/settings")) {
    const part = PARTS["/settings"]?.find((p) => pathname === p.to || pathname.startsWith(p.to + "/"));
    crumbs = part ? [{ label: "Configuration", to: PARTS["/settings"][0].to }, { label: part.label }] : [{ label: "Configuration" }];
  } else if (pathname.startsWith("/profile")) crumbs = [{ label: "Account" }, { label: "My account" }];
  if (clientName && crumbs.length) { const last = crumbs[crumbs.length - 1]; crumbs = [...crumbs.slice(0, -1), { ...last, to: last.to ?? hit?.item.to }, { label: clientName }]; }
  return crumbs;
}

export function AdminShell({ children }: { children: ReactNode }) {
  const t = useT();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);
  // moving between sections blurs the new page in; moving between one client's own tabs keeps the client frame still
  const sectionKey = /^\/c\/\d+/.exec(pathname)?.[0] ?? pathname.split("/").slice(0, 2).join("/");
  const crm = pathname.startsWith("/crm");
  const chatPage = pathname.startsWith("/crm/ai/assistant"); // the assistant is a chat that fills the frame edge to edge, no gap or inner corners
  const clientRoute = /^\/c\/(\d+)(\/|$)/.exec(pathname);
  const clientMeta = useApi<{ client: { id: number; name: string; logo_url: string | null; brand_color: string } }>(clientRoute ? `/clients/${clientRoute[1]}/meta` : null);
  const title = clientRoute ? clientMeta.data?.client.name ?? "Client" : PAGE_TITLE(pathname);
  const crumbs = useCrumbs(pathname, clientRoute ? clientMeta.data?.client.name : undefined);
  const [tip, setTip] = useState<{ label: string; top: number; height: number; left: number } | null>(null);
  const tipApi: Tip = {
    show: (label, el) => { const r = el.getBoundingClientRect(); setTip({ label, top: r.top, height: r.height, left: r.right + 8 }); },
    hide: () => setTip(null),
  };
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("ma_sidebar") === "1"; } catch { return false; }
  });
  const toggle = () =>
    setCollapsed((c) => {
      try { localStorage.setItem("ma_sidebar", c ? "0" : "1"); } catch { /* storage unavailable: the choice just won't persist */ }
      return !c;
    });
  // The narrow sidebar never opens by itself: pointing at an item only shows its name. Open it with the button and the page moves over.
  const narrow = collapsed;
  // Each new page starts at its top (the scroller outlives the route change).
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [pathname]);
  const signOut = async () => {
    await logout();
    navigate("/login");
  };
  const { tabs: PHONE_TABS, settings: canSettings } = useNav();
  const activeIdx = PHONE_TABS.findIndex((tab) => onItem(tab, pathname)); // -1 (a place that is not one of this role's tabs, Settings...) hides the pill; those live in the menu at the top right

  return (
    <div className={`${crm ? "flex h-dvh flex-col overflow-hidden" : "min-h-screen md:flex md:h-dvh md:flex-col md:overflow-hidden"} transition-[padding] duration-300 ease-[var(--ease-out)] md:py-3 md:pr-3 ${collapsed ? "md:pl-[4.5rem]" : "md:pl-[14rem]"}`}>
      <CommandMenu />
      {/* Desktop and tablet: sidebar */}
      {/* No card of its own: it sits on the page background. Icons stay in the same column open and collapsed (centre 28px from the sidebar's left edge). */}
      <aside aria-label="Main" className={`fixed inset-y-3 left-2 z-20 hidden flex-col gap-1 overflow-hidden px-2 py-1 transition-[width] duration-300 ease-[var(--ease-out)] md:flex ${narrow ? "w-14" : "w-52"}`}>
        <div className="flex h-10 shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => { setTip(null); toggle(); }}
            aria-label={t(collapsed ? "Expand sidebar" : "Collapse sidebar")}
            aria-expanded={!collapsed}
            onMouseEnter={(e) => tipApi.show(t(collapsed ? "Expand sidebar" : "Collapse sidebar"), e.currentTarget)}
            onMouseLeave={tipApi.hide}
            onFocus={(e) => tipApi.show(t(collapsed ? "Expand sidebar" : "Collapse sidebar"), e.currentTarget)}
            onBlur={tipApi.hide}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink2 hover:bg-pane/60 hover:text-ink"
          >
            <Icon name="menu" className="h-4 w-4" />
          </button>
          <NavLink to="/" tabIndex={narrow ? -1 : 0} aria-hidden={narrow} className={`inline-flex min-h-10 items-center px-1 ${fade(narrow)}`}><Wordmark /></NavLink>
        </div>
        <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
          <NavGroups collapsed={narrow} tip={tipApi} />
          <div>
            <GroupRow label="Account" collapsed={narrow} />
            <div className="space-y-0.5">
              {canSettings && (PARTS[SETTINGS.to]
                ? <GroupItem item={SETTINGS} parts={PARTS[SETTINGS.to]} collapsed={narrow} tip={tipApi} />
                : <NavLink to={SETTINGS.to} onClick={tipApi.hide} aria-label={narrow ? t(SETTINGS.label) : undefined} {...tipProps(narrow ? tipApi : undefined, t(SETTINGS.label))} className={({ isActive }) => `${linkCls(isActive)} ${squareCls(narrow)}`}>
                  <Icon name={SETTINGS.icon} className="h-4 w-4 shrink-0" />
                  <span aria-hidden={narrow} className={fade(narrow)}>{t(SETTINGS.label)}</span>
                </NavLink>)}
            </div>
          </div>
        </nav>
        {/* the person, as a card at the foot of the sidebar: opens Profile */}
        <NavLink
          to="/profile"
          onClick={tipApi.hide}
          aria-label={narrow ? t("My account") : undefined}
          {...tipProps(narrow ? tipApi : undefined, t("My account"))}
          className={({ isActive }) => `shrink-0 flex min-h-11 md:min-h-8 items-center gap-2 rounded-2xl border transition-colors py-1 pl-[5px] pr-3 ${narrow ? "border-transparent" : ""} ${isActive ? "border-transparent bg-ink/[0.07]" : narrow ? "hover:bg-ink/[0.04]" : "border-ink/[0.06] hover:bg-ink/[0.04]"}`}
        >
          <span className="shrink-0"><Avatar name={user?.name ?? ""} size={28} /></span>
          <span aria-hidden={narrow} className={`flex min-w-0 flex-1 items-center gap-2 ${fade(narrow)}`}>
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{user?.name}</span>
                <span className="block truncate text-xs text-muted">{user?.email}</span>
              </span>
              <Icon name="chevronDown" className="h-4 w-4 shrink-0 -rotate-90 text-muted" />
            </>
          </span>
        </NavLink>
      </aside>
      {/* The name of the item the pointer or focus is on, only while the sidebar is narrow (or on its own button). Fixed, so the sidebar's scroll never clips it. */}
      {tip && (
        <div role="tooltip" className="pointer-events-none fixed z-40 hidden items-center md:flex" style={{ top: tip.top, height: tip.height, left: tip.left }}>
          <span className="whitespace-nowrap rounded-lg bg-tip px-2 py-1 text-xs font-medium text-on-tip shadow-[0_6px_20px_rgba(24,24,24,0.25)]">{tip.label}</span>
        </div>
      )}

      {/* Phone: flat top bar, no capsule. A progressive blur grows toward the top edge behind it, so the page melts under the bar as it scrolls. */}
      <header className={`${crm ? "relative shrink-0" : "sticky"} top-0 z-20 flex items-center gap-2 px-3 pb-1 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden`}>
        <ProgressiveBlur edge="top" className="absolute inset-x-0 top-0 -z-10 h-[calc(100%+1.5rem)]" />
        <NavLink to="/" aria-label={CRM_ONLY ? PRODUCT_NAME : t("Home")} className="inline-flex min-h-11 md:min-h-8 min-w-11 shrink-0 items-center"><Wordmark compact /></NavLink>
        {clientRoute && clientMeta.data ? (
          // on a client page the bar names the client once, as the picker (logo, name, switch), so the tabs below keep the whole row
          <div className="min-w-0 flex-1"><ClientSwitcher bar wide current={{ ...clientMeta.data.client, brand_color: clientMeta.data.client.brand_color ?? "" }} /></div>
        ) : (
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{t(title)}</span>
        )}
        <LangSwitch compact className="min-h-11 md:min-h-8 w-11 shrink-0" />
        <button
          type="button"
          onClick={() => setMore(true)}
          aria-haspopup="dialog"
          aria-label={t("Menu")}
          className="press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface text-ink2 shadow-[var(--shadow-soft)] hover:text-ink"
        >
          <Icon name="menu" className="h-5 w-5" />
        </button>
      </header>

      {/* The CRM is an app of its own: it fills the window, nothing around it scrolls, and each pane scrolls inside itself. */}
      <div className={crm ? "flex min-h-0 flex-1 flex-col overflow-hidden md:rounded-3xl md:border md:border-rim/70 md:bg-pane/45 md:shadow-[var(--shadow-soft)]"         : "md:flex md:min-h-0 md:flex-1 md:flex-col md:overflow-hidden md:rounded-3xl md:border md:border-rim/70 md:bg-pane/45 md:shadow-[var(--shadow-soft)]"}>
        <TopBar crumbs={crumbs} clientId={clientRoute ? Number(clientRoute[1]) : null} sticky={false} />
        {crm ? (
          <main className={chatPage ? "min-h-0 flex-1 overflow-hidden pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-0" : "min-h-0 flex-1 overflow-hidden px-3 pb-[calc(5.75rem+env(safe-area-inset-bottom))] pt-3 md:px-4 md:pb-4"}><div key={sectionKey} className="swap-in h-full">{children}</div></main>
        ) : (
          // The frame (rounded card, top bar) stays put on a desktop screen and only the page scrolls inside it, cut off by its corners.
          <div ref={scroller} className="md:min-h-0 md:flex-1 md:overflow-y-auto">
            <main className="mx-auto max-w-7xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-5 md:px-6 md:pb-8 md:pt-4"><div key={sectionKey} className="swap-in">{children}</div></main>
          </div>
        )}
      </div>

      {/* Phone: four daily tabs plus More, over a progressive blur that grows toward the bottom edge */}
      <ProgressiveBlur edge="bottom" className="fixed inset-x-0 bottom-0 z-20 h-[calc(6.5rem+env(safe-area-inset-bottom))] md:hidden" />
      <nav aria-label="Main" data-glass className={`fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-full p-1 md:hidden ${glassCls}`}>
        <div className="relative grid" style={{ gridTemplateColumns: `repeat(${PHONE_TABS.length}, minmax(0, 1fr))` }}>
          {/* one glass pill that glides to the active tab instead of each tab lighting up on its own */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-raised/90 shadow-[0_2px_10px_rgba(24,24,24,0.12)] transition-[transform,opacity] duration-[380ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ width: `${100 / PHONE_TABS.length}%`, transform: `translateX(${activeIdx * 100}%)`, opacity: activeIdx < 0 ? 0 : 1 }}
          />
          {PHONE_TABS.map((tab, i) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={`press relative flex min-h-[3.25rem] flex-col items-center justify-center gap-0.5 rounded-full text-xs font-medium transition-colors ${activeIdx === i ? "text-musawara-ink" : "text-ink2"}`}
            >
              <Icon name={tab.icon} className="h-5 w-5" />
              <span className="leading-none">{t(tab.label)}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      {more && (
        <Sheet title={t("Menu")} side="right" onClose={() => setMore(false)}>
          <nav aria-label="All sections" className="flex flex-col gap-4 pt-2">
            <NavGroups onNavigate={() => setMore(false)} />
            <div className="space-y-0.5 border-t border-border pt-3">
              {canSettings && (
                <NavLink to={SETTINGS.to} onClick={() => setMore(false)} className={({ isActive }) => linkCls(isActive)}>
                  <Icon name={SETTINGS.icon} className="h-4 w-4 shrink-0" />
                  {t(SETTINGS.label)}
                </NavLink>
              )}
              <NavLink to="/profile" onClick={() => setMore(false)} className={({ isActive }) => linkCls(isActive)}>
                <Avatar name={user?.name ?? ""} size={22} />
                <span className="min-w-0 truncate">{t("My account")} · {user?.name}</span>
              </NavLink>
              <div className="px-1 pb-1"><LangSwitch className="w-full" /></div>
              <button onClick={signOut} className={`${linkCls(false)} w-full`}>{t("Sign out")}</button>
            </div>
          </nav>
        </Sheet>
      )}
    </div>
  );
}
