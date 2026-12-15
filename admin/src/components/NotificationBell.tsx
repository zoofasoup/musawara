// The one bell in the top bar. Two kinds of notice, each only for people who may open that area: ads alerts nobody has
// acknowledged yet (same rule as Home's "Open alerts"; picking one lands on that client's Needs action card), and content
// notices (a card was moved to your step; picking one opens the card and marks it read).
import { Link } from "react-router-dom";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Bell } from "@/lib/icons";
import { api, useApi } from "../lib/api";
import { useCan } from "../lib/can";
import { useT } from "../context/LangContext";
import { fmtDateTime } from "../lib/format";
import { useState } from "react";

type Open = {
  count: number;
  alerts: { id: number; type: string; severity: string; message: string; created_at: string; client_id: number; client_name: string; entity_name: string | null }[];
};

type Notice = { id: number; plan_id: number; title: string; client_name: string; message: string; created_at: string; read_at: string | null };

export function NotificationBell() {
  const t = useT();
  const can = useCan();
  const [shown, setShown] = useState(false);
  const { data, reload } = useApi<Open>(can("ads") ? "/admin/alerts/open" : null);
  const notices = useApi<{ notifications: Notice[] }>(can("content") ? "/admin/plan/notifications" : null);
  if (!can("ads") && !can("content")) return null;
  const unread = notices.data?.notifications.filter((n) => !n.read_at) ?? [];
  const alerts = data?.alerts ?? [];
  const count = (data?.count ?? 0) + unread.length;
  return (
    <Popover open={shown} onOpenChange={(o) => { setShown(o); if (o) { reload(); notices.reload(); } }}>
      <PopoverTrigger
        aria-label={`${t("Notifications")}${count ? `: ${count}` : ""}`}
        className="press relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-ink2 hover:bg-surface2 hover:text-ink"
      >
        <Bell className="h-[18px] w-[18px]" />
        {count > 0 && (
          <span className="tnum absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-crit px-1 text-xs font-semibold leading-none text-on-tone">{count > 9 ? "9+" : count}</span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 gap-0 p-0">
        <p className="border-b border-border/70 px-4 py-3 text-sm font-medium text-ink">{t("Notifications")}</p>
        {count === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted">{t("No open alerts. All clear.")}</p>
        ) : (
          <ul className="max-h-96 divide-y divide-border/70 overflow-y-auto">
            {unread.map((n) => (
              <li key={`n${n.id}`}>
                <Link to={`/planning?card=${n.plan_id}`} onClick={() => { setShown(false); api(`/admin/plan/notifications/${n.id}/read`, { body: {} }).then(notices.reload).catch(() => {}); }} className="block w-full px-4 py-3 text-left hover:bg-surface2">
                  <span className="flex items-center justify-between gap-2 text-xs text-muted"><span className="truncate font-medium text-ink2">{n.client_name}</span><span className="shrink-0">{t("Content")}</span></span>
                  <span className="mt-0.5 line-clamp-2 text-sm text-ink">{n.title}: {n.message}</span>
                </Link>
              </li>
            ))}
            {alerts.map((a) => (
              <li key={a.id}>
                <Link to={`/c/${a.client_id}/creatives#needs-action`} onClick={() => setShown(false)} className="block w-full px-4 py-3 text-left hover:bg-surface2">
                  <span className="flex items-center justify-between gap-2 text-xs text-muted"><span className="truncate font-medium text-ink2">{a.client_name}</span><span className="tnum shrink-0">{fmtDateTime(a.created_at)}</span></span>
                  <span className="mt-0.5 line-clamp-2 text-sm text-ink">{a.entity_name ? `${a.entity_name}: ` : ""}{a.message}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {(data?.count ?? 0) > alerts.length && <p className="border-t border-border/70 px-4 py-2 text-xs text-muted">{`+${data!.count - alerts.length} ${t("more, shown on Home")}`}</p>}
      </PopoverContent>
    </Popover>
  );
}
