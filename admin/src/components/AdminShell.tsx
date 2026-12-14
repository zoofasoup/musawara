// The team's app frame: a grouped sidebar on desktop, a short tab bar with a "More" sheet on phones, and the
// client switcher that scopes every page. Clients get a different, simpler frame (see Layout).
import { CommandMenu } from "./CommandMenu";
import { useMemo, useState, type ReactNode } from "react";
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
import { featureForPath, type StaffRole } from "../../shared/permissions";
import { userCan } from "../lib/can";
import { CRM_ONLY, PRODUCT_NAME } from "../lib/product";

type Item = { to: string; label: string; icon: IconName; end?: boolean; also?: string[] };
/** The menu (audit 2026-12-12, 3a): eight places in four groups of at most three. Labels are English keys; lib/i18n.ts gives the Indonesian. */
const HOME: Item = { to: "/", label: "Home", icon: "home", end: true };
const TASKS: Item = { to: "/today", label: "My tasks", icon: "check", also: ["/board"] };
const CLIENTS: Item = { to: "/clients", label: "Clients", icon: "building", also: ["/c"] };
const CONTENT: Item = { to: "/planning", label: "Content", icon: "clock" };
const APPROVALS: Item = { to: "/approvals", label: "Approvals", icon: "checkCircle" };
const PROJECTS: Item = { to: "/projects", label: "Projects", icon: "chart" };
const CRM: Item = { to: "/crm", label: "CRM", icon: "users" };
const INPUT: Item = { to: "/input", label: "Data input", icon: "spend" };
const GROUPS: { label: string; items: Item[] }[] = [
  { label: "Work", items: [HOME, TASKS, CLIENTS] },
  { label: "Production", items: [CONTENT, APPROVALS, PROJECTS] },
  { label: "Selling", items: [CRM] },
  { label: "Data", items: [INPUT] },
];
const SETTINGS: Item = { to: "/settings", label: "Settings", icon: "sliders" };
/** Phone tabs per role: the four places that role uses all day, in order. Anything the role cannot open is skipped and
 *  the rest of the menu fills up to four; everything else is in the menu at the top right. */
const PHONE_BY_ROLE: Record<StaffRole, Item[]> = {
  owner: [HOME, CLIENTS, TASKS, CRM],
  ads: [HOME, CLIENTS, TASKS, INPUT],
  content: [TASKS, CONTENT, APPROVALS, CLIENTS],
  crm: [CRM, TASKS, CLIENTS],
};
const onItem = (i: Item, pathname: string) =>
  i.to === "/" ? pathname === "/" : [i.to, ...(i.also ?? [])].some((to) => pathname === to || pathname.startsWith(to + "/"));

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
  `flex min-h-11 items-center gap-2.5 rounded-full px-3 text-[13px] font-medium md:min-h-9 ${
    active ? "bg-white text-ink shadow-[var(--shadow-soft)]" : "text-ink2 hover:bg-white/60 hover:text-ink"
  }`;

/** Name of the current area, for the slim phone top bar. */
const PAGE_TITLE = (pathname: string) => {
  const hit = GROUPS.flatMap((g) => g.items).find((i) => onItem(i, pathname));
  return hit?.label ?? (pathname.startsWith("/settings") ? "Settings" : pathname.startsWith("/profile") ? "Profile" : "");
};

function NavGroups({ onNavigate, collapsed = false }: { onNavigate?: () => void; collapsed?: boolean }) {
  const t = useT();
  const { pathname } = useLocation();
  const { groups } = useNav();
  return (
    <>
      {groups.map((g) => (
        <div key={g.label}>
          {/* the same row height open and collapsed, so every item stays exactly where the pointer was */}
          {collapsed ? <div className="flex h-5 items-center px-2"><div className="w-full border-t border-border" /></div> : <p className="flex h-5 items-center px-3 text-xs font-medium text-muted">{t(g.label)}</p>}
          <div className="space-y-0.5">
            {g.items.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end} onClick={onNavigate} title={collapsed ? t(i.label) : undefined} aria-label={collapsed ? t(i.label) : undefined} className={() => `${linkCls(onItem(i, pathname))} ${collapsed ? "justify-center px-0" : ""}`}>
                <Icon name={i.icon} className="h-4 w-4 shrink-0" />
                {!collapsed && t(i.label)}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

/** "Work › Planning": where you are, in a pill above the page (tablet and up). */
function Crumb({ pathname }: { pathname: string }) {
  const t = useT();
  const hit = GROUPS.flatMap((g) => g.items.map((i) => ({ group: g.label, item: i }))).find(({ item }) => onItem(item, pathname));
  const crumbs = hit ? [hit.group, hit.item.label] : pathname.startsWith("/settings") ? ["Settings"] : pathname.startsWith("/profile") ? ["Account", "Profile"] : [];
  if (!crumbs.length) return null;
  return (
    <nav aria-label="Breadcrumb" className="hidden px-6 pt-4 md:block">
      <ol className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/70 px-4 py-1.5 text-xs text-muted shadow-[var(--shadow-soft)]">
        {crumbs.map((c, i) => (
          <li key={c} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden="true">›</span>}
            <span className={i === crumbs.length - 1 ? "font-medium text-ink" : ""}>{t(c)}</span>
          </li>
        ))}
      </ol>
    </nav>
  );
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
  const clientRoute = /^\/c\/(\d+)(\/|$)/.exec(pathname);
  const clientMeta = useApi<{ client: { name: string } }>(clientRoute ? `/clients/${clientRoute[1]}/meta` : null);
  const title = clientRoute ? clientMeta.data?.client.name ?? "Client" : PAGE_TITLE(pathname);
  const [hover, setHover] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("ma_sidebar") === "1"; } catch { return false; }
  });
  const toggle = () =>
    setCollapsed((c) => {
      try { localStorage.setItem("ma_sidebar", c ? "0" : "1"); } catch { /* storage unavailable: the choice just won't persist */ }
      return !c;
    });

  // Collapsed sidebars open while the pointer (or keyboard focus) is on them, over the page, without moving it.
  const narrow = collapsed && !hover;
  const peek = collapsed && hover;
  const signOut = async () => {
    await logout();
    navigate("/login");
  };
  const { tabs: PHONE_TABS, settings: canSettings } = useNav();
  const activeIdx = PHONE_TABS.findIndex((tab) => onItem(tab, pathname)); // -1 (a place that is not one of this role's tabs, Settings...) hides the pill; those live in the menu at the top right

  return (
    <div className={`${crm ? "flex h-dvh flex-col overflow-hidden" : "min-h-screen"} transition-[padding] duration-200 md:py-3 md:pr-3 ${collapsed ? "md:pl-[5.5rem]" : "md:pl-[16.5rem]"}`}>
      <CommandMenu />
      {/* Desktop and tablet: sidebar */}
      <aside aria-label="Main" className={`fixed inset-y-3 left-3 z-20 hidden flex-col gap-4 overflow-y-auto overflow-x-hidden rounded-3xl border border-white/70 py-4 shadow-[var(--shadow-soft)] backdrop-blur-xl transition-[width,background-color] ${peek ? "bg-white/95" : "bg-white/55"} duration-200 md:flex ${narrow ? "w-16 px-2" : "w-60 px-3"} ${peek ? "shadow-[0_12px_40px_rgba(20,24,36,0.18)]" : ""}`}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHover(false); }}
      >
        <div className={`flex h-11 items-center ${narrow ? "justify-center" : "justify-between"}`}>
          {!narrow && <NavLink to="/" className="inline-flex min-h-11 items-center px-1.5"><Wordmark /></NavLink>}
          <button
            type="button"
            onClick={toggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink2 hover:bg-surface2 hover:text-ink"
          >
            <Icon name="menu" className="h-4 w-4" />
          </button>
        </div>
        <nav className="flex flex-1 flex-col gap-4">
          <NavGroups collapsed={narrow} />
        </nav>
        <div className="space-y-0.5 border-t border-border pt-3">
          <div className={narrow ? "flex justify-center pb-1" : "px-1 pb-1"}><LangSwitch compact={narrow} className={narrow ? "w-11" : "w-full"} /></div>
          {canSettings && <NavLink to={SETTINGS.to} title={narrow ? t(SETTINGS.label) : undefined} aria-label={narrow ? t(SETTINGS.label) : undefined} className={({ isActive }) => `${linkCls(isActive)} ${narrow ? "justify-center px-0" : ""}`}>
            <Icon name={SETTINGS.icon} className="h-4 w-4 shrink-0" />
            {!narrow && t(SETTINGS.label)}
          </NavLink>}
          <NavLink
            to="/profile"
            title={narrow ? "Profile" : undefined}
            aria-label={narrow ? "Profile" : undefined}
            className={({ isActive }) => `${linkCls(isActive)} ${narrow ? "justify-center px-0" : ""}`}
          >
            <Avatar name={user?.name ?? ""} size={22} />
            {!narrow && <span className="min-w-0 truncate">{user?.name}</span>}
          </NavLink>
        </div>
      </aside>

      {/* Phone: slim top bar with the page name */}
      <header data-glass className={`${crm ? "relative shrink-0" : "sticky"} top-2 z-20 mx-3 mt-2 flex items-center gap-2 rounded-full py-1 pl-3 pr-1.5 md:hidden ${glassCls}`}>
        <NavLink to="/" aria-label={CRM_ONLY ? PRODUCT_NAME : t("Home")} className="inline-flex min-h-11 min-w-11 shrink-0 items-center"><Wordmark compact /></NavLink>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{t(title)}</span>
        <LangSwitch compact className="min-h-11 w-11 shrink-0 !rounded-full px-0" />
        <button
          type="button"
          onClick={() => setMore(true)}
          aria-haspopup="dialog"
          aria-label={t("Menu")}
          className="press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-white/70"
        >
          <Icon name="menu" className="h-5 w-5" />
        </button>
      </header>

      {/* The CRM is an app of its own: it fills the window, nothing around it scrolls, and each pane scrolls inside itself. */}
      <div className={crm ? "flex min-h-0 flex-1 flex-col overflow-hidden md:rounded-3xl md:border md:border-white/70 md:bg-white/45 md:shadow-[var(--shadow-soft)]" : "md:min-h-[calc(100dvh-1.5rem)] md:rounded-3xl md:border md:border-white/70 md:bg-white/45 md:shadow-[var(--shadow-soft)]"}>
        {!crm && !clientRoute && <Crumb pathname={pathname} />}{/* the CRM and client pages start with their own bar */}
        {crm ? (
          <main className="min-h-0 flex-1 overflow-hidden px-3 pb-[calc(5.75rem+env(safe-area-inset-bottom))] pt-3 md:px-4 md:pb-4"><div key={sectionKey} className="swap-in h-full">{children}</div></main>
        ) : (
          <main className="mx-auto max-w-7xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-5 md:px-6 md:pb-8 md:pt-4"><div key={sectionKey} className="swap-in">{children}</div></main>
        )}
      </div>

      {/* Phone: four daily tabs plus More */}
      <nav aria-label="Main" data-glass className={`fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-full p-1 md:hidden ${glassCls}`}>
        <div className="relative grid" style={{ gridTemplateColumns: `repeat(${PHONE_TABS.length}, minmax(0, 1fr))` }}>
          {/* one glass pill that glides to the active tab instead of each tab lighting up on its own */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-white/90 shadow-[0_2px_10px_rgba(20,24,36,0.12)] transition-[transform,opacity] duration-[380ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ width: `${100 / PHONE_TABS.length}%`, transform: `translateX(${activeIdx * 100}%)`, opacity: activeIdx < 0 ? 0 : 1 }}
          />
          {PHONE_TABS.map((tab, i) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={`press relative flex min-h-[3.25rem] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition-colors ${activeIdx === i ? "text-musawara-ink" : "text-ink2"}`}
            >
              <Icon name={tab.icon} className="h-5 w-5" />
              <span className="leading-none">{t(tab.label)}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      {more && (
        <Sheet title={t("Menu")} onClose={() => setMore(false)}>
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
                <span className="min-w-0 truncate">{t("Profile")} · {user?.name}</span>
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
