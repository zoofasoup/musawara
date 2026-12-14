// A client's Sales tab (audit 2026-12-12, PR 8): one place for "how many sales, and from where". The source switch picks the
// closings typed by CS (the sheet sync or an upload), the Jubelio orders or the Shopee orders; only the sources this client has
// are offered. Uploading is not done here: "Upload sales" opens Data input for the same client. The old Orders and Shopee tabs
// redirect here (?source=jubelio / ?source=shopee).

import { useNavigate, useSearchParams } from "react-router-dom";
import { useApi } from "../lib/api";
import { useCan } from "../lib/can";
import { fmtAgo, fmtDateTime, fmtNum, fmtRp } from "../lib/format";
import { CardSkeleton, ErrorState, SectionTitle } from "../components/ui";
import { Btn, Empty, Panel, Pill, useNotify, type Notify } from "../components/kit";
import { Callout } from "../components/Callout";
import { PageHeader } from "../components/PageHeader";
import { Segmented } from "../components/Segmented";
import { useClientScope } from "../context/ClientScope";
import { SalesGrid, type SavedSale } from "./SalesGrid";
import { JubelioOrders } from "./Orders";
import { Shopee } from "./Shopee";
import { useState } from "react";

type Source = "cs" | "jubelio" | "shopee";

export function Sales({ clientId }: { clientId: number }) {
  const can = useCan();
  const nav = useNavigate();
  const { setClientId } = useClientScope();
  const [params, setParams] = useSearchParams();
  const jubelio = useApi<{ connected: boolean }>(`/jubelio/status?client_id=${clientId}`);
  const shopee = useApi<{ configured: boolean; connected: boolean }>(`/shopee/status?client_id=${clientId}`);

  const hasJubelio = !!jubelio.data?.connected;
  // Shopee is offered once the server is set up, also before the shop is connected: the connect step lives in that view.
  const sources: Array<{ value: Source; label: string }> = [
    ...(hasJubelio ? [{ value: "jubelio" as const, label: "Jubelio" }] : []),
    { value: "cs", label: "CS sheet" },
    ...(shopee.data?.configured ? [{ value: "shopee" as const, label: shopee.data.connected ? "Shopee" : "Connect Shopee" }] : []),
  ];
  const asked = params.get("source") as Source | null;
  // A Jubelio client is counted from Jubelio, so that view comes first; everyone else starts on the CS closings.
  const source: Source = asked && sources.some((s) => s.value === asked) ? asked : hasJubelio ? "jubelio" : "cs";
  const pick = (s: Source) => {
    params.set("source", s);
    setParams(params, { replace: true });
  };
  const upload = () => {
    setClientId(clientId);
    nav("/input?tab=sales");
  };
  const waiting = (jubelio.loading && !jubelio.data) || (shopee.loading && !shopee.data);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Sales"
        subtitle="Every sale recorded for this client, by where it came from."
        actions={can("spend") ? <Btn icon="database" onClick={upload}>Upload sales</Btn> : undefined}
      />
      {waiting ? (
        <CardSkeleton lines={3} />
      ) : (
        <>
          {sources.length > 1 && <Segmented label="Where the sales came from" value={source} onChange={pick} options={sources} />}
          {source === "jubelio" && <JubelioOrders clientId={clientId} />}
          {source === "shopee" && <Shopee />}
          {source === "cs" && <CsSales clientId={clientId} jubelio={hasJubelio} />}
        </>
      )}
    </div>
  );
}

/** Closings from the CS team's sheet or an upload, with their Meta state, and what was sent to Meta for this client. */
function CsSales({ clientId, jubelio }: { clientId: number; jubelio: boolean }) {
  const { notify, node } = useNotify();
  const [refreshKey, setRefreshKey] = useState(0);
  const changed = () => setRefreshKey((k) => k + 1);
  return (
    <div className="space-y-6">
      {node}
      {jubelio && (
        <Callout tone="info" compact>
          This client's sales are counted from Jubelio. These closings from the CS sheet only say which sales came from ads.
        </Callout>
      )}
      <SavedSales clientId={clientId} refreshKey={refreshKey} notify={notify} onChanged={changed} />
      <section className="space-y-3">
        <SectionTitle>Sent to Meta</SectionTitle>
        <History clientId={clientId} refreshKey={refreshKey} />
      </section>
    </div>
  );
}

function SavedSales({ clientId, refreshKey, notify, onChanged }: { clientId: number; refreshKey: number; notify: Notify; onChanged: () => void }) {
  const { data, loading, error, reload } = useApi<{ months: any[]; rows: SavedSale[]; sheetSync: { at: string; inserted: number; updated: number; error?: string } | null }>(
    `/admin/conversions/sales?client_id=${clientId}&k=${refreshKey}`
  );
  if (loading && !data) return <CardSkeleton lines={3} />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data || data.months.length === 0) return <Empty icon="database" title="No sales saved yet" hint="Sales appear here once the CS Google Sheet syncs, or after an upload in Data input." />;
  const total = data.months.reduce((s, m) => s + m.n, 0);
  const sent = data.months.reduce((s, m) => s + (m.sent ?? 0), 0);
  const value = data.months.reduce((s, m) => s + (m.value ?? 0), 0);
  const cancelled = data.months.reduce((s, m) => s + (m.cancelled ?? 0), 0);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 text-xs">
        <Pill tone="neutral">{fmtNum(total)} sales · {fmtRp(value)}</Pill>
        <Pill tone="good" icon="check">{fmtNum(sent)} sent to Meta</Pill>
        <Pill tone="neutral" icon="database">{fmtNum(total - sent)} dashboard only</Pill>
        {cancelled > 0 && <Pill tone="crit">{fmtNum(cancelled)} cancelled (not counted)</Pill>}
      </div>
      {data.sheetSync && (
        <p className={`text-xs ${data.sheetSync.error ? "text-crit" : "text-muted"}`}>
          {data.sheetSync.error
            ? `Google Sheet sync failed ${fmtAgo(data.sheetSync.at)}: ${data.sheetSync.error}`
            : `Google Sheet synced ${fmtAgo(data.sheetSync.at)} · ${fmtNum(data.sheetSync.inserted)} new, ${fmtNum(data.sheetSync.updated)} checked`}
        </p>
      )}
      <SalesGrid rows={data.rows} months={data.months} notify={notify} onChanged={onChanged} />
    </div>
  );
}

function History({ clientId, refreshKey }: { clientId: number; refreshKey: number }) {
  const { data, loading, error, reload } = useApi<{ batches: any[] }>(`/admin/conversions/batches?k=${refreshKey}`);
  if (loading && !data) return <CardSkeleton lines={2} />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  const mine = (data?.batches ?? []).filter((b) => b.client_id === clientId);
  if (!mine.length) return <Empty compact icon="database" title="Nothing sent to Meta yet" hint="Every send appears here with what was sent, skipped and failed." />;
  return (
    <Panel className="divide-y divide-border">
      {mine.map((b) => (
        <div key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3.5 text-xs">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
              <span className="truncate">{b.filename || `Batch #${b.id}`}</span>
              {b.is_test ? <Pill tone="warn">Test</Pill> : null}
            </p>
            <p className="text-muted">{fmtDateTime(b.created_at)}</p>
          </div>
          <Pill tone="good" icon="check">{fmtNum(b.sent ?? 0)} sent</Pill>
          {b.failed > 0 && <Pill tone="crit">{b.failed} failed</Pill>}
          {b.uncertain > 0 && <Pill tone="warn">{b.uncertain} uncertain</Pill>}
          {!b.is_test && b.value_sent > 0 && <span className="tnum text-ink2">{fmtRp(b.value_sent)}</span>}
        </div>
      ))}
    </Panel>
  );
}
