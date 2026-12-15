// A client's Ringkasan (Overview): did the ads pay off in this period? Money story (MoneyStory), one trend, and callouts for open
// alerts and approvals. A brand that sells through marketplaces gets the same story per platform (PlatformOverview). Campaigns,
// winners, creatives and pacing live on the Ads tab. The read-only share link still shows the Meta view with every number (MetaSections).

import { useState } from "react";
import { Link } from "react-router-dom";
import { api, useApi } from "../lib/api";
import { onAccent } from "../lib/color";
import { fmtDateTime, fmtRp, hoursSince } from "../lib/format";
import { useSharedRange } from "../lib/range";
import { useAuth } from "../context/AuthContext";
import { Callout } from "../components/Callout";
import type { Alert } from "../components/AlertFeed";
import { ClientAvatar } from "../components/Layout";
import { MetaSections, type Meta, type Summary } from "../components/MetaSections";
import { MoneyStory, type MoneyTotals } from "../components/MoneyStory";
import { MetricTrend, type TrendDay } from "../components/MetricTrend";
import { Bento } from "../components/kit";
import type { SharedRange } from "../lib/range";
import { PlatformOverview } from "../components/PlatformOverview";
import { RangeBar } from "../components/RangeBar";
import { CardSkeleton, ErrorState } from "../components/ui";
import type { Creative } from "../components/CreativeCards";
import { Btn, useNotify } from "../components/kit";
import { NeedsAction } from "../components/NeedsAction";

function StaleBanner({ accounts }: { accounts: Meta["accounts"] }) {
  const stale = accounts.filter((a) => {
    const h = hoursSince(a.last_sync);
    return a.last_sync_status === "failed" || h == null || h > 26;
  });
  if (accounts.length === 0 || stale.length === 0) return null;
  const oldest = stale[0];
  return (
    <Callout tone="warn" className="mb-4">
      Data may be stale: {oldest.account_name ?? "an account"} {oldest.last_sync ? `last synced ${fmtDateTime(oldest.last_sync)}` : "has not synced yet"}
      {oldest.last_sync_status === "failed" ? " and the last sync failed" : ""}.
    </Callout>
  );
}

const money = (t: Summary["current"] | undefined): MoneyTotals | null =>
  t ? { spend: t.ad_spend, leads: t.leads, purchases: t.purchases, value: t.purchase_value } : null;

/** Ringkasan of a client that sells no marketplace goods: Meta leads and the recorded sales against every ad rupiah. */
function ClientSummary({ clientId, period, meta }: { clientId: number; period: SharedRange; meta: Meta }) {
  const { query, compareOn } = period;
  const summary = useApi<Summary>(`/clients/${clientId}/summary?${query}`);
  const trend = useApi<{ days: TrendDay[]; compare?: TrendDay[]; bucket?: "day" | "week" | "month" }>(`/clients/${clientId}/trend?${query}`);
  const c = summary.data?.current;
  // Leads, CPL and the trend are Meta only; ad spend, CPA and ROAS count every ad platform. Say so when they differ.
  const spendNote = c && c.ad_spend > c.spend ? { text: `Meta ${fmtRp(c.spend)}`, tone: "muted" as const } : undefined;
  return (
    <div className="grid gap-4">
      {summary.error ? (
        <ErrorState message={summary.error} onRetry={summary.reload} />
      ) : (
        <MoneyStory
          now={money(c)}
          before={money(summary.data?.previous)}
          targetCpa={meta.client.target_cpa}
          marginPct={meta.client.margin_pct}
          compare={compareOn}
          loading={summary.loading && !summary.data}
          spendNote={spendNote}
        />
      )}
      <Bento title={trend.data?.bucket === "month" ? "Monthly trend" : trend.data?.bucket === "week" ? "Weekly trend" : "Daily trend"} subtitle="Meta spend, leads and purchases">
        {trend.loading && !trend.data ? (
          <CardSkeleton lines={5} />
        ) : trend.error ? (
          <ErrorState message={trend.error} onRetry={trend.reload} />
        ) : (
          <MetricTrend days={trend.data?.days ?? []} compare={compareOn ? trend.data?.compare : undefined} />
        )}
      </Bento>
      <p className="text-xs text-muted">
        Campaigns, winners, creatives and budget pacing are on the <Link to={`/c/${clientId}/creatives`} className="font-medium text-musawara-ink underline">Ads tab</Link>.
      </p>
    </div>
  );
}

export function ClientDashboard({ clientId, share = false }: { clientId: number; share?: boolean }) {
  const { user } = useAuth();
  const framed = user?.role !== "client"; // the team's ClientFrame names the page; the client portal does not
  const period = useSharedRange();
  const meta = useApi<Meta>(`/clients/${clientId}/meta`);
  const alerts = useApi<{ alerts: Alert[] }>(`/clients/${clientId}/alerts`);
  const ads = useApi<{ ads: Creative[] }>(!share && user?.role === "admin" ? `/clients/${clientId}/creatives?from=${period.range.from}&to=${period.range.to}` : null);
  // client users see how many approvals are waiting for them (the API refuses everyone else)
  const pendingApprovals = useApi<{ requests: unknown[] }>(!share && user?.role === "client" ? `/approvals/${clientId}/requests?status=pending` : null);

  // "Sync now" (admins only): pulls this client's Meta ads data. It runs in the background on the
  // server; give it a moment, then reload every panel (the campaign table remounts via syncTick).
  const { notify, node } = useNotify();
  const [syncing, setSyncing] = useState(false);
  const [syncTick, setSyncTick] = useState(0);
  async function syncNow() {
    setSyncing(true);
    try {
      const r = await api<{ ads: boolean; sheet: boolean; orders: boolean }>(`/admin/clients/${clientId}/sync`, { method: "POST", body: {} });
      const what = [r.ads && "ads", r.sheet && "the Google Sheet", r.orders && "Jubelio orders"].filter(Boolean).join(", ");
      notify(`Sync started for ${what}. Numbers refresh in a moment.`);
      setTimeout(() => {
        meta.reload();
        alerts.reload();
        setSyncTick((t) => t + 1);
        setSyncing(false);
      }, 20_000);
    } catch (e: any) {
      notify(e.message ?? "Could not start the sync", "err");
      setSyncing(false);
    }
  }

  const accent = meta.data?.client.brand_color ?? "#7a2de3";
  const lastSync = meta.data?.accounts.map((a) => a.last_sync).filter(Boolean).sort().at(-1) ?? null;

  if (meta.error) return <ErrorState message={meta.error} onRetry={meta.reload} />;

  return (
    <div style={{ ["--accent" as any]: accent, ["--on-accent" as any]: onAccent(accent) }}>
      {node}
      {/* header: the signed-in pages get it from ClientFrame; the public share link has no frame */}
      {!share && !framed && meta.data && <h1 className="sr-only">{meta.data.client.name}</h1>}
      {share && (
        <div className="mb-3 flex items-center gap-3">
          {meta.data ? (
            <>
              <ClientAvatar name={meta.data.client.name} logoUrl={meta.data.client.logo_url} color={accent} size={10} />
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold leading-tight text-ink">{meta.data.client.name}</h1>
                <p className="tnum text-xs text-muted">
                  {lastSync ? `Updated ${fmtDateTime(lastSync)}` : "Not synced yet"}
                  {" · "}
                  {meta.data.accounts.length} {meta.data.accounts.length === 1 ? "account" : "accounts"}
                </p>
              </div>
            </>
          ) : (
            <div className="h-10 w-48 skeleton" />
          )}
        </div>
      )}

      {/* toolbar: secondary pages on the left, date range on the right */}
      <div className="mb-4 flex flex-col gap-3 md:flex-row-reverse md:flex-wrap md:items-center md:justify-between md:gap-2">
        <RangeBar
          value={period}
          actions={<>
            {!share && user?.role === "admin" && <Btn icon="refresh" loading={syncing} onClick={syncNow} aria-label={syncing ? "Syncing…" : "Sync now"} title="Sync now" className="w-11 px-0" />}
            {!share && <Btn icon="chart" render={<Link to={`/c/${clientId}/report`} />} nativeButton={false} aria-label="Report" title="Report" className="w-11 px-0" />}
          </>}
        />
        <div className="hidden gap-2 md:flex">
          {!share && user?.role === "admin" && (
            <Btn icon="refresh" loading={syncing} onClick={syncNow}>
              {syncing ? "Syncing…" : "Sync now"}
            </Btn>
          )}
          {!share && (
            <Btn icon="chart" render={<Link to={`/c/${clientId}/report`} />} nativeButton={false}>
              Report
            </Btn>
          )}
        </div>
      </div>

      {meta.data && <StaleBanner accounts={meta.data.accounts} />}

      {!share && user?.role === "admin" && <NeedsAction compact limit={3} clientId={clientId} ads={ads.loading || ads.error ? (ads.error ? [] : undefined) : ads.data?.ads ?? []} canAck />}

      {(pendingApprovals.data?.requests.length ?? 0) > 0 && (
        <Callout tone="accent" to={`/c/${clientId}/approvals`} className="mb-4">
          {pendingApprovals.data!.requests.length === 1 ? "1 item is" : `${pendingApprovals.data!.requests.length} items are`} waiting for your approval.
        </Callout>
      )}

      {share ? (
        <MetaSections clientId={clientId} period={period} share />
      ) : !meta.data ? (
        <CardSkeleton lines={6} />
      ) : !meta.data.marketplace ? (
        <ClientSummary key={syncTick} clientId={clientId} period={period} meta={meta.data} />
      ) : (
        <PlatformOverview clientId={clientId} period={period} targetCpa={meta.data.client.target_cpa} marginPct={meta.data.client.margin_pct} reloadKey={syncTick} />
      )}
    </div>
  );
}
