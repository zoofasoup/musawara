// Campaign table in the Ads Manager layout, on the shared DataTable: delivery, budget, spend, leads,
// cost per lead, link clicks, CPC, CTR, frequency, plus a totals row. Headers sort (lib/tableSort).
// Drill down campaigns → ad sets → ads (thumbnails); tap a row or its arrow, children load lazily.
// Phones keep Campaign (with its delivery), Spend, Leads and CPL; the rest hides below md / lg / xl.

import { Input } from "@/components/ui/input";
import { Segmented } from "./Segmented";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { useApi } from "../lib/api";
import { fmtNum, fmtPct, fmtRp } from "../lib/format";
import { CardSkeleton, Delta, ErrorState, Skeleton, StatusBadge } from "./ui";
import { Empty } from "./kit";
import { DataTable, DataTableRow, type Column } from "./DataTable";
import { nextSort, sortRows, type SortState } from "../lib/tableSort";

export type Entity = {
  entity_id: string;
  name: string | null;
  level: string;
  status: string | null;
  effective_status: string | null;
  objective: string | null;
  daily_budget: number | null;
  lifetime_budget: number | null;
  thumbnail_url: string | null;
  spend: number;
  impressions: number;
  clicks: number;
  link_clicks: number;
  reach: number;
  leads: number;
  cpl: number | null;
  ctr: number | null;
  frequency: number | null;
  previous: { spend: number; leads: number; cpl: number | null; ctr: number | null };
};

type SortKey = "name" | "spend" | "leads" | "cpl" | "link_clicks" | "cpc" | "ctr" | "frequency";

const cpcOf = (e: { spend: number; link_clicks: number }) => (e.link_clicks > 0 ? e.spend / e.link_clicks : null);

function sortValue(e: Entity, key: SortKey): number | string | null {
  if (key === "name") return String(e.name ?? "");
  if (key === "cpc") return cpcOf(e);
  return e[key] as number | null;
}

const sortEntities = (rows: Entity[], { key, dir }: SortState<SortKey>) => sortRows(rows, (e) => sortValue(e, key), dir, key === "cpl" || key === "cpc");

type Level = "campaign" | "adset" | "ad";
const NEXT_LEVEL: Record<Level, "adset" | "ad" | null> = { campaign: "adset", adset: "ad", ad: null };
/** One line of the table: a campaign, or an ad set / ad opened under it. */
type Node = { e: Entity; level: Level; depth: number };
const indent = (depth: number) => ({ paddingLeft: depth * 24 });

function budgetText(e: Entity, level: string): string {
  if (e.daily_budget) return `${fmtRp(e.daily_budget)} / day`;
  if (e.lifetime_budget) return `${fmtRp(e.lifetime_budget)} lifetime`;
  return level === "campaign" ? "Ad set budget" : "–";
}

/** The rows under an opened campaign or ad set, loaded when it opens, drawn with the table's own columns. */
function EntityRows({ clientId, columns, level, parentId, query, depth, sort, isOpen, toggle }: {
  clientId: number;
  columns: Column<Node>[];
  level: "adset" | "ad";
  parentId: string;
  query: string;
  depth: number;
  sort: SortState<SortKey>;
  isOpen: (id: string) => boolean;
  toggle: (id: string) => void;
}) {
  const { data, error, loading, reload } = useApi<{ entities: Entity[] }>(
    `/clients/${clientId}/entities?level=${level}&parent_id=${encodeURIComponent(parentId)}&${query}`
  );
  const note = (content: ReactNode, cls = "") => (
    <tr><td colSpan={columns.length} className={`px-3 py-2 text-xs ${cls}`}><div style={indent(depth)}>{content}</div></td></tr>
  );

  if (loading) return note(<Skeleton className="h-4 w-1/2" />);
  if (error) return note(<>Failed to load: {error} <button className="underline" onClick={reload}>retry</button></>, "text-crit");
  const rows = sortEntities(data?.entities ?? [], sort);
  if (rows.length === 0) return note("No delivery in this period.", "text-muted");
  const next = NEXT_LEVEL[level];
  return (
    <>
      {rows.map((e) => (
        <Fragment key={e.entity_id}>
          <DataTableRow compact columns={columns} row={{ e, level, depth }} className="bg-surface2/40 hover:bg-surface2" onClick={next ? () => toggle(e.entity_id) : undefined} />
          {next && isOpen(e.entity_id) && (
            <EntityRows clientId={clientId} columns={columns} level={next} parentId={e.entity_id} query={query} depth={depth + 1} sort={sort} isOpen={isOpen} toggle={toggle} />
          )}
        </Fragment>
      ))}
    </>
  );
}

type Show = "all" | "active" | "off";

export function EntityTable({ clientId, from, to, compare, bare }: { clientId: number; from: string; to: string; compare?: { from: string; to: string } | null; bare?: boolean }) {
  const query = `from=${from}&to=${to}${compare ? `&compFrom=${compare.from}&compTo=${compare.to}` : ""}`;
  const { data, error, loading, reload } = useApi<{ entities: Entity[] }>(
    `/clients/${clientId}/entities?level=campaign&${query}`
  );
  const [sort, setSort] = useState<SortState<SortKey>>({ key: "spend", dir: -1 });
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [show, setShow] = useState<Show>("all");
  const [search, setSearch] = useState("");

  const all = data?.entities ?? [];
  const campaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = all.filter((e) => {
      const active = (e.effective_status ?? e.status) === "ACTIVE";
      if (show === "active" && !active) return false;
      if (show === "off" && active) return false;
      return !q || (e.name ?? "").toLowerCase().includes(q);
    });
    return sortEntities(rows, sort);
  }, [all, show, search, sort]);

  const total = useMemo(() => {
    const t = campaigns.reduce(
      (a, e) => ({
        spend: a.spend + e.spend,
        impressions: a.impressions + e.impressions,
        clicks: a.clicks + e.clicks,
        link_clicks: a.link_clicks + e.link_clicks,
        leads: a.leads + e.leads,
      }),
      { spend: 0, impressions: 0, clicks: 0, link_clicks: 0, leads: 0 }
    );
    return {
      ...t,
      cpl: t.leads > 0 ? t.spend / t.leads : null,
      cpc: t.link_clicks > 0 ? t.spend / t.link_clicks : null,
      ctr: t.impressions > 0 ? (t.clicks / t.impressions) * 100 : null,
    };
  }, [campaigns]);

  if (loading) return <CardSkeleton lines={6} />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (all.length === 0)
    return <Empty title="No campaign activity in this period" hint="Data appears after the first sync." />;

  const activeCount = all.filter((e) => (e.effective_status ?? e.status) === "ACTIVE").length;
  const chips: Array<{ k: Show; l: string; n: number }> = [
    { k: "all", l: "All", n: all.length },
    { k: "active", l: "Active", n: activeCount },
    { k: "off", l: "Off", n: all.length - activeCount },
  ];

  const isOpen = (id: string) => expanded.has(id);
  const toggle = (id: string) =>
    setExpanded((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const columns: Column<Node>[] = [
    {
      key: "name",
      header: "Campaign",
      sortable: true,
      total: `Results from ${campaigns.length} campaign${campaigns.length === 1 ? "" : "s"}`,
      cell: ({ e, level, depth }) => {
        const open = isOpen(e.entity_id);
        return (
          <div className="flex max-w-[9rem] items-center gap-2 sm:max-w-none" style={indent(depth)}>
            {NEXT_LEVEL[level] ? (
              <button
                onClick={(ev) => { ev.stopPropagation(); toggle(e.entity_id); }}
                className="w-4 shrink-0 text-muted hover:text-ink"
                aria-label={open ? "Collapse" : "Expand"}
                aria-expanded={open}
              >
                {open ? "▾" : "▸"}
              </button>
            ) : e.thumbnail_url ? (
              <img src={e.thumbnail_url} alt="" className="h-8 w-8 shrink-0 rounded object-cover" loading="lazy" />
            ) : (
              <span className="w-4 shrink-0" />
            )}
            <div className="min-w-0">
              <p className={`truncate text-[13px] text-ink ${level === "campaign" ? "font-medium" : ""}`} title={e.name ?? e.entity_id}>{e.name ?? e.entity_id}</p>
              {level === "campaign" && e.objective && <p className="truncate text-xs uppercase tracking-wide text-muted">{e.objective.replace(/^OUTCOME_/, "")}</p>}
              <div className="mt-1 md:hidden"><StatusBadge status={e.effective_status ?? e.status} /></div>
            </div>
          </div>
        );
      },
    },
    { key: "delivery", header: "Delivery", hideBelow: "md", cell: ({ e }) => <StatusBadge status={e.effective_status ?? e.status} /> },
    { key: "budget", header: "Budget", numeric: true, hideBelow: "xl", className: "text-[12px] text-ink2", cell: ({ e, level }) => budgetText(e, level) },
    { key: "spend", header: "Spend", numeric: true, sortable: true, total: fmtRp(total.spend), cell: ({ e }) => fmtRp(e.spend) },
    { key: "leads", header: "Leads", numeric: true, sortable: true, total: fmtNum(total.leads), cell: ({ e }) => fmtNum(e.leads) },
    {
      key: "cpl",
      header: "CPL · Δ",
      numeric: true,
      sortable: true,
      total: fmtRp(total.cpl),
      cell: ({ e }) => <>{fmtRp(e.cpl)}<Delta current={e.cpl} previous={e.previous.cpl} direction="lower-better" className="ml-1.5" /></>,
    },
    { key: "link_clicks", header: "Link clicks", numeric: true, sortable: true, hideBelow: "lg", className: "text-ink2", total: fmtNum(total.link_clicks), cell: ({ e }) => fmtNum(e.link_clicks) },
    { key: "cpc", header: "CPC", numeric: true, sortable: true, hideBelow: "lg", className: "text-ink2", total: fmtRp(total.cpc), cell: ({ e }) => fmtRp(cpcOf(e)) },
    { key: "ctr", header: "CTR", numeric: true, sortable: true, hideBelow: "lg", className: "text-ink2", total: fmtPct(total.ctr), cell: ({ e }) => fmtPct(e.ctr) },
    { key: "frequency", header: "Freq", numeric: true, sortable: true, hideBelow: "lg", className: "text-ink2", total: "", cell: ({ e }) => fmtNum(e.frequency, 1) },
  ];

  return (
    <div className={bare ? "overflow-hidden rounded-2xl border border-border/70 bg-surface shadow-[var(--shadow-soft)]" : "overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--shadow-soft)]"}>
      {/* filters, like the Ads Manager tabs + search */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border/70 p-3">
        <Segmented label="Delivery filter" value={show} onChange={setShow} options={chips.map((c) => ({ value: c.k, label: c.l, badge: c.n }))} />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name"
          aria-label="Search campaigns"
          className="min-h-11 min-w-0 flex-1 rounded-full border border-border2 bg-surface px-3 text-xs text-ink placeholder:text-muted lg:min-h-8 sm:max-w-[16rem]"
        />
      </div>

      <DataTable
        bare
        compact
        columns={columns}
        rows={campaigns.map((e): Node => ({ e, level: "campaign", depth: 0 }))}
        getKey={(n) => n.e.entity_id}
        onRowClick={(n) => toggle(n.e.entity_id)}
        sort={sort}
        onSort={(key) => setSort((s) => nextSort(s, key as SortKey, key === "name" ? 1 : -1))}
        empty="No campaigns match this filter."
        subRows={(n) =>
          isOpen(n.e.entity_id) && (
            <EntityRows clientId={clientId} columns={columns} level="adset" parentId={n.e.entity_id} query={query} depth={1} sort={sort} isOpen={isOpen} toggle={toggle} />
          )
        }
      />
    </div>
  );
}
