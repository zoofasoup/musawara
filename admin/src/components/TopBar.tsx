// The one bar above every team page (tablet and up), the same height and the same places everywhere: where you are on the
// left (breadcrumb); on the right Search, the client, Language and Notifications, always in that order so nothing moves from
// page to page. A page's own tabs (client tabs, CRM tabs) sit below it, its title and actions in PageHeader.
import { Fragment } from "react";
import { Search } from "@/lib/icons";
import { useApi } from "../lib/api";
import { fmtDateTime } from "../lib/format";
import { useT } from "../context/LangContext";
import { Btn } from "./kit";
import { Link, useLocation } from "react-router-dom";
import { ClientSwitcher } from "./ClientSwitcher";
import { LangSwitch } from "./LangSwitch";
import { NotificationBell } from "./NotificationBell";

/** Every control on the bar looks the same: white, a clear outline, no shadow, so each one reads as a button. */
export const barBtn = "!h-10 !rounded-xl !border !border-border !bg-surface !shadow-none hover:!bg-surface2";

type Meta = {
  client: { id: number; name: string; logo_url: string | null; brand_color: string };
  accounts: Array<{ last_sync: string | null }>;
};

/** `sticky` is off for the CRM, whose frame never scrolls (a sticky offset inside it would push the bar down). */
/** Pages that follow the team's shared client choice (useClientScope): the bar's picker drives them, so they carry no picker of their own on desktop. */
const SCOPED = ["/planning", "/approvals", "/projects", "/input", "/board"];

/** A step of the path above the page: with `to` it is a link you can go back to, without it (the page you are on, or a group) it is plain text. */
export type Crumb = { label: string; to?: string };

export function TopBar({ crumbs, clientId, sticky = true }: { crumbs: Crumb[]; clientId: number | null; sticky?: boolean }) {
  const t = useT();
  const { pathname } = useLocation();
  const meta = useApi<Meta>(clientId ? `/clients/${clientId}/meta` : null);
  const lastSync = meta.data?.accounts.map((a) => a.last_sync).filter(Boolean).sort().at(-1) ?? null;
  const n = meta.data?.accounts.length ?? 0;
  return (
    <header className={`${sticky ? "sticky top-0" : ""} z-30 hidden h-14 shrink-0 items-center justify-between gap-4 rounded-t-3xl border-b border-rim/70 bg-pane/60 px-6 backdrop-blur-xl md:flex print:hidden`}>
      <nav aria-label="Breadcrumb" className="min-w-0">
        <ol className="flex items-center gap-1 text-sm text-muted">
          {crumbs.map((c, i) => (
            <Fragment key={`${i}-${c.label}`}>
              {i > 0 && <li aria-hidden="true">›</li>}
              <li className={`truncate ${i === crumbs.length - 1 ? "font-medium text-ink" : ""}`}>
                {c.to && i < crumbs.length - 1 ? <Link to={c.to} className="rounded-md hover:text-ink hover:underline">{t(c.label)}</Link> : t(c.label)}
              </li>
            </Fragment>
          ))}
        </ol>
      </nav>
      <div className="flex shrink-0 items-center gap-2">
        <Btn tone="secondary" onClick={() => window.dispatchEvent(new Event("open-search"))} aria-label={t("Search")} className={`${barBtn} min-w-36 justify-start gap-2 px-3 text-sm font-normal text-muted lg:min-w-44`}>
          <Search className="h-4 w-4 shrink-0" />
          <span>{t("Search")}</span>
          <kbd className="ml-auto hidden rounded-md bg-surface3 px-1 py-0.5 text-xs font-medium text-ink2 lg:inline">⌘K</kbd>
        </Btn>
        <ClientSwitcher
          bar
          scoped={SCOPED.some((p) => pathname === p || pathname.startsWith(`${p}/`))}
          current={meta.data ? meta.data.client : null}
          subtitle={`${lastSync ? `${t("Updated")} ${fmtDateTime(lastSync)}` : t("Not synced yet")} · ${n} ${t(n === 1 ? "account" : "accounts")}`}
        />
        <LangSwitch className={`${barBtn} px-3`} />
        <NotificationBell />
      </div>
    </header>
  );
}
