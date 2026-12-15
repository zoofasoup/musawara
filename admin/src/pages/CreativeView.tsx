// The Ads page: everything for a media buying decision in one period: Meta numbers, trend and campaigns (MetaSections), then every
// ad with delivery and a verdict against the client's own ads, then the Shopee and TikTok totals (their reports have no campaigns).

import { NativeSelect } from "@/components/ui/native-select";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useApi } from "../lib/api";
import { fmtNum, fmtRp } from "../lib/format";
import { useSharedRange } from "../lib/range";
import { MetaSections, type Meta } from "../components/MetaSections";
import { PLATFORM_NAME, totalsOf, type Platforms } from "../components/PlatformOverview";
import { PageHeader } from "../components/PageHeader";
import { DataTable } from "../components/DataTable";
import { RangeBar } from "../components/RangeBar";
import { CreativeGrid, type Creative } from "../components/CreativeCards";
import { CardSkeleton, ErrorState, SectionTitle } from "../components/ui";
import { Bento, Empty } from "../components/kit";
import { CreativeQuadrant } from "../components/CreativeQuadrant";
import { jumpToAd } from "../components/NeedsAction";
import { Segmented } from "../components/Segmented";
import { Btn } from "../components/kit";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const SORTS: Record<string, [string, (a: Creative, b: Creative) => number]> = {
  cpl: ["Best cost / lead", (a, b) => (a.cpl ?? Infinity) - (b.cpl ?? Infinity)],
  spend: ["Spend", (a, b) => b.spend - a.spend],
  hook: ["Hook rate", (a, b) => (b.hook_rate ?? -1) - (a.hook_rate ?? -1)],
  hold: ["Hold rate", (a, b) => (b.hold_rate ?? -1) - (a.hold_rate ?? -1)],
  // Meta's upload time is not stored; the first day an ad spent is the closest honest signal, and it is what shows new content first.
  recent: ["Recently launched", (a, b) => (b.first_date ?? "").localeCompare(a.first_date ?? "") || b.spend - a.spend],
  ctr: ["Link CTR", (a, b) => (b.link_ctr ?? -1) - (a.link_ctr ?? -1)],
};

export function CreativeView({ clientId }: { clientId: number }) {
  const period = useSharedRange();
  const { range } = period;
  const [sort, setSort] = useState("cpl");
  const [params, setParams] = useSearchParams();
  const only = params.get("filter") === "weak" ? "weak" : "all";
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<{ ads: Creative[] }>(`/clients/${clientId}/creatives?from=${range.from}&to=${range.to}`);
  const meta = useApi<Meta>(`/clients/${clientId}/meta`);
  const platforms = useApi<Platforms>(meta.data?.marketplace ? `/clients/${clientId}/platforms?from=${range.from}&to=${range.to}` : null);
  const ads = useMemo(
    () => [...(data?.ads ?? [])].filter((a) => only === "all" || (a.verdict === "weak" || a.verdict === "fatigued")).sort(SORTS[sort][1]),
    [data, sort, only],
  );
  // "Go to ad" on the Overview arrives as ?ad=<id>: scroll to that card once the ads are on the page
  const target = params.get("ad");
  useEffect(() => {
    if (!target || loading || !data) return;
    const id = window.setTimeout(() => jumpToAd(target), 150);
    return () => window.clearTimeout(id);
  }, [target, loading, data]);

  return (
    <div>
      <PageHeader title="Ads" actions={<><RangeBar value={period} />{user?.role === "admin" && <Btn icon="chart" render={<Link to={`/c/${clientId}/report`} />} nativeButton={false} className="max-md:hidden">Report</Btn>}</>} />
      <MetaSections clientId={clientId} period={period}>
      {user?.role === "admin" && !loading && !error && (data?.ads.length ?? 0) >= 3 && (
        <Bento title="Winners & Losers" subtitle="Spend across, cost per lead up. Tap a dot to jump to its card." className="mb-6">
          <CreativeQuadrant ads={data!.ads} onSelect={jumpToAd} />
        </Bento>
      )}
      <SectionTitle
        right={
          <div className="flex items-center gap-2">
          <Segmented value={only} onChange={(v) => setParams((p) => { const n = new URLSearchParams(p); v === "weak" ? n.set("filter", "weak") : n.delete("filter"); n.delete("ad"); return n; }, { replace: true })} label="Show" options={[{ value: "all", label: "All" }, { value: "weak", label: "Weak or fatigued" }]} />
          <NativeSelect size="sm" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
            {Object.entries(SORTS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
          </NativeSelect>
          </div>
        }
      >
        Ads ({ads.length})
      </SectionTitle>
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <CardSkeleton key={i} lines={4} />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : ads.length === 0 ? (
        <Empty title="No ads with delivery in this period" />
      ) : (
        <CreativeGrid ads={ads} />
      )}
      </MetaSections>
      {platforms.data && (
        <Bento title="Shopee and TikTok ads" subtitle="What each platform reports for its own ads. Campaign detail is not stored." className="mt-4">
          <DataTable
            bare
            compact
            rows={(["shopee", "tiktok"] as const).map((key) => ({ key, ...totalsOf(platforms.data!, key) }))}
            getKey={(r) => r.key}
            columns={[
              { key: "platform", header: "Platform", className: "whitespace-nowrap font-medium", cell: (r) => PLATFORM_NAME[r.key] },
              { key: "spend", header: "Ad spend", numeric: true, cell: (r) => (r.spend ? fmtRp(r.spend) : "–") },
              { key: "sales", header: "Sales from its ads", numeric: true, hideBelow: "sm", cell: (r) => (r.sales ? fmtRp(r.sales) : "–") },
              { key: "count", header: "Purchases", numeric: true, hideBelow: "sm", cell: (r) => (r.count ? fmtNum(r.count) : "–") },
              { key: "roas", header: "ROAS", numeric: true, cell: (r) => (r.roas == null ? "–" : `${fmtNum(r.roas, 2)}x`) },
              { key: "cpa", header: "CPA", numeric: true, cell: (r) => fmtRp(r.cpa) },
            ]}
          />
          {platforms.data.estimated.length > 0 && <p className="mt-3 text-xs text-muted">Monthly totals are spread evenly per day, so parts of a month are estimates.</p>}
        </Bento>
      )}
    </div>
  );
}
