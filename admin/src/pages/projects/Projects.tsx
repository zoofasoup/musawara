// The big projects of a month, per brand. At a glance: how many are on track, at risk or late; each project's bar over the days of
// the month with its progress and the one-line reason. On a phone the same information is a list.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Segmented } from "../../components/Segmented";
import { ClientFilter } from "../../components/ClientFilter";
import { PageHeader } from "../../components/PageHeader";
import { CardSkeleton, ErrorState } from "../../components/ui";
import { Btn, Empty, Nested, RowList } from "../../components/kit";
import { useClientScope } from "../../context/ClientScope";
import { useApi } from "../../lib/api";
import { HEALTH, HealthPill, ProgressBar, range, shortDay, type Health, type ProjectRow } from "./shared";
import { ProjectSheet } from "./ProjectSheet";

const nowMonth = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }).slice(0, 7);
const shift = (m: string, by: number) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + by, 1)).toISOString().slice(0, 7);
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

const COUNTED: Health[] = ["late", "at_risk", "on_track"];

function Timeline({ rows, month, today, showItems }: { rows: ProjectRow[]; month: string; today: string; showItems: boolean }) {
  const total = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
  const days = Array.from({ length: total }, (_, i) => i + 1);
  const weekend = (d: number) => [0, 6].includes(new Date(`${month}-${String(d).padStart(2, "0")}T00:00:00Z`).getUTCDay());
  /** Day of this month a date falls on, clipped to the month. */
  const col = (ymd: string) => (ymd < `${month}-01` ? 1 : ymd.slice(0, 7) > month ? total : Number(ymd.slice(8)));
  const left = (d: number) => `${((d - 1) / total) * 100}%`;
  const todayDay = today.startsWith(month) ? Number(today.slice(8)) : null;
  const brands = [...new Set(rows.map((r) => r.client_name))];

  return (
    <div className="hidden overflow-x-auto rounded-2xl bg-surface p-3 shadow-[var(--shadow-soft)] md:block">
      <div className="min-w-[44rem]">
        <div className="flex">
          <div className="w-56 shrink-0" />
          <div className="relative flex flex-1">
            {days.map((d) => <span key={d} className={`flex-1 py-1 text-center text-[10px] ${d === todayDay ? "font-bold text-ink" : "text-muted"}`}>{d}</span>)}
          </div>
        </div>
        {brands.map((brand) => (
          <section key={brand} aria-label={brand}>
            <h2 className="mt-2 rounded-lg bg-surface2 px-2 py-1 text-xs font-semibold text-ink2">{brand}</h2>
            {rows.filter((r) => r.client_name === brand).map((p) => {
              const a = col(p.start_date), b = col(p.end_date);
              return (
                <div key={p.id} className="flex items-stretch border-b border-border/50 last:border-0">
                  <div className="w-56 shrink-0 py-2 pr-3">
                    <Link to={`/projects/${p.id}`} className="block truncate text-sm font-medium text-ink hover:underline">{p.title}</Link>
                    <span className="mt-0.5 flex items-center gap-1.5"><HealthPill health={p.verdict.health} /><span className="tnum text-xs text-muted">{p.verdict.percent}%</span></span>
                    <span className="block truncate text-xs text-muted" title={p.verdict.reason}>{p.verdict.reason}</span>
                  </div>
                  <div className="relative flex-1 py-2">
                    {days.filter(weekend).map((d) => <span key={d} aria-hidden className="absolute inset-y-0 bg-surface2/70" style={{ left: left(d), width: `${100 / total}%` }} />)}
                    {todayDay && <span aria-hidden className="absolute inset-y-0 w-0.5 bg-crit" style={{ left: `calc(${left(todayDay)} + ${50 / total}%)` }} />}
                    <Link to={`/projects/${p.id}`} aria-label={`${p.title}, ${range(p)}, ${HEALTH[p.verdict.health].label}, ${p.verdict.percent}% done`}
                      className="relative block h-6 overflow-hidden rounded-lg bg-surface3 hover:ring-2 hover:ring-[var(--accent)]" style={{ marginLeft: left(a), width: `${((b - a + 1) / total) * 100}%` }}>
                      <span className={`block h-full opacity-80 ${HEALTH[p.verdict.health].bar}`} style={{ width: `${p.verdict.percent}%` }} />
                      <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${HEALTH[p.verdict.health].bar}`} />
                    </Link>
                    {showItems && p.items.filter((i) => i.date && i.date.startsWith(month)).map((i) => (
                      <span key={`${i.kind}-${i.id}`} className="relative mt-1 block h-4">
                        <span aria-hidden className={`absolute top-1 h-2.5 w-2.5 rounded-full ${i.done ? "bg-good" : i.overdue ? "bg-crit" : "bg-muted"}`} style={{ left: `calc(${left(col(i.date!))} + ${50 / total}% - 5px)` }} />
                        <span className="absolute top-0 max-w-[40%] truncate text-[11px] text-ink2" style={col(i.date!) > total * 0.6 ? { right: `calc(${100 - ((col(i.date!) - 1) / total) * 100}% + 4px)` } : { left: `calc(${left(col(i.date!))} + ${100 / total}% + 4px)` }}>{i.title}</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}

export function Projects() {
  const { clientId } = useClientScope();
  const [month, setMonth] = useState(nowMonth);
  const [only, setOnly] = useState<Health | null>(null);
  const [mode, setMode] = useState<"projects" | "items">("projects");
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const data = useApi<{ today: string; projects: ProjectRow[] }>(`/admin/plan/projects?month=${month}${clientId ? `&client_id=${clientId}` : ""}`);

  if (data.error) return <ErrorState message={data.error} onRetry={data.reload} />;
  const all = data.data?.projects ?? [];
  const rows = only ? all.filter((p) => p.verdict.health === only) : all;

  return (
    <div className="space-y-4">
      <PageHeader title="Projects" subtitle="The big projects of the month and how they are doing."
        actions={<><ClientFilter /><Btn tone="primary" icon="plus" onClick={() => setCreating(true)}>New project</Btn></>} />

      <div className="flex flex-wrap items-center gap-2">
        <Btn tone="ghost" size="icon" aria-label="Previous month" onClick={() => setMonth(shift(month, -1))}><ChevronLeft className="h-4 w-4" /></Btn>
        <span className="min-w-36 text-center text-sm font-semibold text-ink">{monthLabel(month)}</span>
        <Btn tone="ghost" size="icon" aria-label="Next month" onClick={() => setMonth(shift(month, 1))}><ChevronRight className="h-4 w-4" /></Btn>
        {month !== nowMonth() && <Btn tone="ghost" size="sm" onClick={() => setMonth(nowMonth())}>This month</Btn>}
        <div className="ml-auto hidden md:block"><Segmented label="Show" value={mode} onChange={setMode} options={[{ value: "projects", label: "Projects" }, { value: "items", label: "With items" }]} /></div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {COUNTED.map((h) => (
          <Nested key={h} className={only === h ? "ring-2 ring-[var(--accent)]" : ""}>
            <Btn tone="ghost" className="w-full flex-col" aria-pressed={only === h} onClick={() => setOnly(only === h ? null : h)}>
              <span className="tnum text-2xl font-semibold text-ink">{all.filter((p) => p.verdict.health === h).length}</span>
              <HealthPill health={h} />
            </Btn>
          </Nested>
        ))}
      </div>

      {data.loading && !data.data ? (
        <CardSkeleton lines={5} />
      ) : all.length === 0 ? (
        <Empty icon="chart" title="No projects this month" hint="Add the big ones, for example Musafar Overseas or the Hari Ibu campaign." action={<Btn tone="primary" icon="plus" onClick={() => setCreating(true)}>New project</Btn>} />
      ) : rows.length === 0 ? (
        <Empty icon="check" title="Nothing in this status" action={<Btn onClick={() => setOnly(null)}>Show all projects</Btn>} />
      ) : (
        <>
          <Timeline rows={rows} month={month} today={data.data!.today} showItems={mode === "items"} />
          <RowList className="md:hidden">
            {rows.map((p) => (
              <li key={p.id}>
                <Link to={`/projects/${p.id}`} className="block space-y-1.5 p-3">
                  <span className="flex items-center justify-between gap-2"><span className="min-w-0 truncate text-sm font-semibold text-ink">{p.title}</span><HealthPill health={p.verdict.health} /></span>
                  <span className="block text-xs text-muted">{p.client_name} · {range(p)}</span>
                  <ProgressBar percent={p.verdict.percent} health={p.verdict.health} label={`${p.title} progress`} />
                  <span className="block text-xs text-ink2">{p.verdict.reason}{p.verdict.next?.date ? ` (${shortDay(p.verdict.next.date)})` : ""}</span>
                </Link>
              </li>
            ))}
          </RowList>
        </>
      )}

      {creating && <ProjectSheet onClose={() => setCreating(false)} onSaved={(id) => navigate(`/projects/${id}`)} />}
    </div>
  );
}
