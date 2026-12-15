// "Needs action", the first card on a client's Ads tab: what to look at today. Open alerts (team members can acknowledge them) and
// running ads judged Weak or Fatigued in the chosen period, biggest spend first. Each row jumps to the ad's card when it is on the page.
// It replaced the separate Alerts tab: /c/:id/alerts now lands here (#needs-action).
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useT } from "../context/LangContext";
import { api, useApi } from "../lib/api";
import { fmtDateTime, fmtRp } from "../lib/format";
import type { Alert } from "./AlertFeed";
import type { Creative } from "./CreativeCards";
import { Bento, Btn, Empty, Pill } from "./kit";
import { CardSkeleton, ErrorState, SeverityDot } from "./ui";

export const NEEDS_ACTION_ID = "needs-action";
const SHOWN = 6;

const TYPE_LABELS: Record<string, string> = {
  cpr_spike: "CPR spike",
  creative_fatigue: "Creative fatigue",
  zero_results: "Zero results",
  budget_pacing: "Budget pacing",
  sync_failure: "Sync failure",
};

/** Scroll to an ad's card and outline it for a moment. */
export function jumpToAd(id: string) {
  const el = document.getElementById(`creative-${id}`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("ring-2", "ring-[var(--accent)]");
  window.setTimeout(() => el.classList.remove("ring-2", "ring-[var(--accent)]"), 1600);
}

const running = (a: Creative) => (a.effective_status ?? a.status ?? "").toUpperCase() === "ACTIVE";

/** `limit` caps the rows shown before "Show all"; `compact` shows nothing at all while there is nothing to act on (the Overview). */
export function NeedsAction({ clientId, ads, canAck, limit = SHOWN, compact }: { clientId: number; ads: Creative[] | undefined; canAck: boolean; limit?: number; compact?: boolean }) {
  const navigate = useNavigate();
  const alerts = useApi<{ alerts: (Alert & { entity_id?: string | null })[] }>(`/clients/${clientId}/alerts`);
  const [all, setAll] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const t = useT();

  const onPage = new Set((ads ?? []).map((a) => a.entity_id));
  const open = (alerts.data?.alerts ?? []).filter((a) => !a.acknowledged);
  const done = (alerts.data?.alerts ?? []).filter((a) => a.acknowledged);
  const weak = (ads ?? []).filter((a) => running(a) && (a.verdict === "weak" || a.verdict === "fatigued")).sort((a, b) => b.spend - a.spend);

  type Row = { key: string; dot: string; title: string; detail: string; pill?: { text: string; tone: "warn" | "crit" }; ad?: string; ack?: number };
  const rows: Row[] = [
    ...open.map<Row>((a) => ({
      key: `alert-${a.id}`,
      dot: a.severity,
      title: a.message,
      detail: `${t(TYPE_LABELS[a.type] ?? a.type)} · ${fmtDateTime(a.created_at)}`,
      ad: a.entity_id && onPage.has(a.entity_id) ? a.entity_id : undefined,
      ack: a.id,
    })),
    ...weak.map<Row>((a) => ({
      key: `ad-${a.entity_id}`,
      dot: a.verdict === "weak" ? "critical" : "warning",
      title: a.name ?? a.entity_id,
      detail: a.verdict === "fatigued"
        ? `${t("Still running, people have seen it too often")} (${t("frequency")} ${a.frequency?.toFixed(1) ?? "–"}) · spend ${fmtRp(a.spend)}`
        : `${t("Still running, costs far more per result than this client's other ads")} · spend ${fmtRp(a.spend)}${a.cpl != null ? ` · CPL ${fmtRp(a.cpl)}` : ""}`,
      pill: a.verdict === "weak" ? { text: "Weak", tone: "crit" } : { text: "Fatigued", tone: "warn" },
      ad: a.entity_id,
    })),
  ];
  const shown = all ? rows : rows.slice(0, limit);

  async function ack(id: number) {
    await api(`/admin/alerts/${id}/ack`, { method: "POST", body: {} });
    alerts.reload();
  }

  if (compact && (alerts.loading || ads === undefined || (rows.length === 0 && done.length === 0))) return null;
  return (
    <>
    {/* the anchor sits above the card, so a jump here shows the title below the sticky client bar */}
    <div id={NEEDS_ACTION_ID} className="scroll-mt-36 md:scroll-mt-28" />
    <Bento
      title="Needs action"
      subtitle={rows.length ? `${rows.length} ${t(rows.length === 1 ? "thing to look at" : "things to look at")}: ${t("open alerts, then running ads judged Weak or Fatigued")}` : "Open alerts and weak running ads show here"}
      className="mb-4"
    >
      {alerts.error ? (
        <ErrorState message={alerts.error} onRetry={alerts.reload} />
      ) : (alerts.loading && !alerts.data) || ads === undefined ? (
        <CardSkeleton lines={3} />
      ) : rows.length === 0 ? (
        <Empty compact title="Nothing needs action" hint="No open alerts and no running ad is judged Weak or Fatigued in this period." />
      ) : (
        <ul className="divide-y divide-border/70">
          {shown.map((r) => (
            <li key={r.key} className="flex flex-wrap items-start gap-2 py-3 sm:flex-nowrap">
              <SeverityDot severity={r.dot} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1">
                  {r.pill && <Pill tone={r.pill.tone} size="sm">{r.pill.text}</Pill>}
                  <p className="min-w-0 text-sm leading-snug text-ink">{r.title}</p>
                </div>
                <p className="mt-0.5 text-xs text-muted">{r.detail}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                {r.ad && <Btn size="sm" onClick={() => navigate(`/c/${clientId}/creatives?ad=${encodeURIComponent(r.ad!)}`)}>Go to ad</Btn>}
                {canAck && r.ack != null && <Btn size="sm" onClick={() => ack(r.ack!)}>Acknowledge</Btn>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {rows.length > limit && (
        <Btn size="sm" tone="ghost" className="mt-1" onClick={() => setAll(!all)}>{all ? "Show fewer" : `${t("Show all")} ${rows.length}`}</Btn>
      )}
      {done.length > 0 && (
        <div className="mt-2 border-t border-border/70 pt-2">
          <Btn size="sm" tone="ghost" onClick={() => setShowDone(!showDone)}>{showDone ? "Hide acknowledged alerts" : `${t("Acknowledged alerts")} (${done.length})`}</Btn>
          {showDone && (
            <ul className="divide-y divide-border/70 opacity-60">
              {done.map((a) => (
                <li key={a.id} className="flex items-start gap-2 py-2">
                  <SeverityDot severity={a.severity} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-snug text-ink">{a.message}</p>
                    <p className="mt-0.5 text-xs text-muted">{t(TYPE_LABELS[a.type] ?? a.type)} · {fmtDateTime(a.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Bento>
    </>
  );
}
