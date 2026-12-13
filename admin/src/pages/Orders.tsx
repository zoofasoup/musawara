// A brand's orders from Jubelio, per month and per sales channel: the Jubelio view of the client's Sales tab. No buyer details are
// stored. Ad spend and ROAS are on the client Overview, not here (audit 2026-12-12, PR 8).
import { Link } from "react-router-dom";
import { useApi } from "../lib/api";
import { fmtDateTime, fmtNum, fmtRp } from "../lib/format";
import { CardSkeleton, ErrorState } from "../components/ui";
import { Empty, Panel } from "../components/kit";
import { Callout } from "../components/Callout";

type Month = { month: string; orders: number; value: number; canceled: number; unpaid: number; channels: Record<string, { orders: number; value: number }> };
type Report = { connected: boolean; channels: string[]; months: Month[]; last_sync_at: string | null; last_error: string | null };

const CHANNEL: Record<string, string> = { SHOPEE: "Shopee", TOKOPEDIA: "Tokopedia", "Shop | Tokopedia": "TikTok / Tokopedia Shop", INTERNAL: "Manual (internal)" };
const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr>{head.map((h, i) => <th key={h} className={`whitespace-nowrap px-3 py-2 text-xs font-medium text-muted ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => <tr key={r[0]} className="border-t border-border">{r.map((c, i) => <td key={i} className={`whitespace-nowrap px-3 py-2 ${i ? "tnum text-right text-ink" : "font-medium text-ink"}`}>{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export function JubelioOrders({ clientId }: { clientId: number }) {
  const report = useApi<Report>(`/jubelio/report?client_id=${clientId}`);
  if (report.error) return <ErrorState message={report.error} onRetry={report.reload} />;
  const d = report.data;

  return (
    <div className="space-y-4">
      {!d ? <CardSkeleton /> : (
        <>
          {d.connected ? (
            <p className="text-xs text-muted">
              From Jubelio, every sales channel. Months follow Asia/Jakarta. {d.last_sync_at ? `Last synced ${fmtDateTime(d.last_sync_at)}` : "Not synced yet"}. It syncs every hour; to sync now use the button on the <Link to={`/c/${clientId}`} className="underline">Overview</Link>.
            </p>
          ) : (
            <Callout tone="warn">Jubelio is not connected for this client yet.</Callout>
          )}
          {d.last_error && <Callout tone="crit" title="The last sync failed">{d.last_error}</Callout>}
          {d.months.length === 0 ? (
            <Empty icon="chart" title="No orders yet" hint="Orders appear here after the first sync." />
          ) : (
            <>
              <Panel className="p-2">
                <h2 className="px-3 pt-2 text-sm font-semibold text-ink">Sales per channel</h2>
                <Table head={["Month", "Paid orders", "Sales", ...d.channels.map((c) => CHANNEL[c] ?? c), "Not paid yet", "Cancelled"]}
                  rows={d.months.map((m) => [monthName(m.month), fmtNum(m.orders), fmtRp(m.value), ...d.channels.map((c) => (m.channels[c] ? `${fmtNum(m.channels[c].orders)} · ${fmtRp(m.channels[c].value)}` : "–")), fmtNum(m.unpaid), fmtNum(m.canceled)])} />
              </Panel>
            </>
          )}
        </>
      )}
    </div>
  );
}
