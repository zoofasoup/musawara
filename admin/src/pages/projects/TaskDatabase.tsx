// The tasks of one project as a database with two views (audit roadmap PR 4 + 5): a Table you can type into and a Board you can drag.
// Same rows either way; "Add a task" takes a title and Enter, so five tasks cost five Enter presses. Tapping a name opens the task sheet.
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { DataTable, type Column } from "../../components/DataTable";
import { Kanban } from "../../components/Kanban";
import { MonthCalendar } from "../../components/MonthCalendar";
import { Timeline } from "../../components/Timeline";
import { Segmented } from "../../components/Segmented";
import { CardSkeleton, ErrorState, SectionTitle } from "../../components/ui";
import { Btn, ConfirmBtn, useNotify } from "../../components/kit";
import { useT } from "../../context/LangContext";
import { api, useApi } from "../../lib/api";
import { fmtMinutes, TimeBox } from "../../components/TimeBox";
import { TaskDocument } from "../../components/BlockEditor/PageDocument";
import { COLUMNS, TaskSheet, type Draft, type Task } from "../Board";
import { shortDay, type Options, type Project } from "./shared";

type Config = { owner: string; status: string; q: string; sort: "manual" | "due" | "title" | "status"; group: "none" | "status" | "owner" };
const NO_FILTER: Config = { owner: "", status: "", q: "", sort: "manual", group: "none" };
type Kind = "table" | "board" | "calendar" | "timeline";
type SavedView = { id: number; name: string; kind: Kind; config_json: string };
type PageData = { databases: Array<{ id: number; source: string; views: SavedView[] }> };
const sameConfig = (a: Config, b: Config) => (Object.keys(a) as Array<keyof Config>).every((k) => a[k] === b[k]);
const parse = (v: SavedView): Config => ({ ...NO_FILTER, ...(JSON.parse(v.config_json) as Partial<Config>) });

const STATUS_ORDER = ["todo", "doing", "review", "done"];
function visible(list: Task[], c: Config): Task[] {
  const q = c.q.trim().toLowerCase();
  const out = list.filter((x) => (!c.owner || String(x.owner_user_id ?? "") === c.owner || (c.owner === "none" && !x.owner_user_id)) && (!c.status || x.status === c.status) && (!q || x.title.toLowerCase().includes(q)));
  if (c.sort === "due") out.sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.id - b.id);
  else if (c.sort === "title") out.sort((a, b) => a.title.localeCompare(b.title));
  else if (c.sort === "status") out.sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.id - b.id);
  return out;
}
function grouped(list: Task[], by: Config["group"], options?: Options): Array<{ key: string; label: string; rows: Task[] }> {
  if (by === "none") return [{ key: "all", label: "", rows: list }];
  const key = (x: Task) => (by === "status" ? x.status : String(x.owner_user_id ?? "none"));
  const keys = by === "status" ? STATUS_ORDER : ["none", ...(options?.owners.map((o) => String(o.id)) ?? [])];
  const label = (k: string) => (by === "status" ? (COLUMNS.find((c) => c.id === k)?.label ?? k) : k === "none" ? "No owner" : options?.owners.find((o) => String(o.id) === k)?.name ?? k);
  return keys.map((k) => ({ key: k, label: label(k), rows: list.filter((x) => key(x) === k) })).filter((g) => g.rows.length > 0);
}

const todayJakarta = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

export function TaskDatabase({ project, options, onChange }: { project: Project; options?: Options; onChange: () => void }) {
  const t = useT();
  const all = useApi<{ tasks: Task[] }>(`/admin/tasks?client_id=${project.client_id}`);
  const page = useApi<PageData>(`/admin/pages/project/${project.id}`);
  const db = page.data?.databases.find((d) => d.source === "tasks");
  const time = useApi<{ entries: Array<{ task_id: number | null; minutes: number }>; total_minutes: number }>(`/admin/time?project_id=${project.id}`);
  const [viewId, setViewId] = useState<number | null>(null);
  const [view, setView] = useState<Kind>("table");
  const [cfg, setCfg] = useState<Config>(NO_FILTER);
  const [naming, setNaming] = useState<string | null>(null);
  const saved = db?.views.find((v) => v.id === viewId) ?? null;
  const dirty = saved ? !sameConfig(cfg, parse(saved)) || view !== saved.kind : !sameConfig(cfg, NO_FILTER);
  const choose = (id: number | null) => {
    setViewId(id);
    const v = db?.views.find((x) => x.id === id);
    if (v) { setView(v.kind); setCfg(parse(v)); } else setCfg(NO_FILTER);
  };
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const { notify, node } = useNotify();
  if (all.error) return <ErrorState message={all.error} onRetry={all.reload} />;
  if (!all.data) return <CardSkeleton lines={3} />;
  const everyTask = all.data.tasks.filter((x) => x.project_id === project.id);
  const now = todayJakarta();
  const rows = visible(everyTask, cfg);
  const groups = grouped(rows, cfg.group, options);
  const refresh = () => { all.reload(); time.reload(); onChange(); };
  const spent = new Map<number, number>();
  for (const e of time.data?.entries ?? []) if (e.task_id) spent.set(e.task_id, (spent.get(e.task_id) ?? 0) + e.minutes);

  const patch = async (task: Task, body: Record<string, unknown>) => {
    try { await api(`/admin/tasks/${task.id}`, { method: "PUT", body }); refresh(); } catch (e: any) { notify(e.message, "err"); throw e; }
  };
  const add = async () => {
    const name = title.trim();
    if (!name || busy) return;
    setBusy(true);
    try {
      await api("/admin/tasks", { body: { client_id: project.client_id, title: name, project_id: project.id } });
      setTitle("");
      refresh();
    } catch (e: any) { notify(e.message, "err"); } finally { setBusy(false); }
  };
  const open = (x: Task) => setDraft({ id: x.id, client_id: String(x.client_id), title: x.title, status: x.status, owner: x.owner_user_id ? String(x.owner_user_id) : "", due_date: x.due_date ?? "", start_date: x.start_date ?? "", project: String(project.id) });

  const columns: Column<Task>[] = [
    { key: "title", header: "Name", cell: (x) => <Btn tone="ghost" size="sm" className={`!h-auto max-w-[16rem] !justify-start whitespace-normal text-left ${x.status === "done" ? "text-muted line-through" : ""}`} onClick={() => open(x)}>{x.title}</Btn> },
    { key: "status", header: "Status", cell: (x) => (
      <NativeSelect aria-label={`${t("Status")}: ${x.title}`} className="w-36" value={x.status} onChange={(e) => void patch(x, { status: e.target.value }).catch(() => {})}>
        {COLUMNS.map((c) => <option key={c.id} value={c.id}>{t(c.label)}</option>)}
      </NativeSelect>
    ) },
    { key: "owner", header: "Owner", hideBelow: "sm", cell: (x) => (
      <NativeSelect aria-label={`${t("Owner")}: ${x.title}`} className="w-40" value={x.owner_user_id ?? ""} onChange={(e) => void patch(x, { owner_user_id: e.target.value ? Number(e.target.value) : null }).catch(() => {})}>
        <option value="">{t("No owner")}</option>
        {options?.owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </NativeSelect>
    ) },
    { key: "time", header: "Time", numeric: true, hideBelow: "lg", cell: (x) => <span className="text-ink2">{spent.get(x.id) ? fmtMinutes(spent.get(x.id)!) : "–"}</span> },
    { key: "due", header: "Due", hideBelow: "md", cell: (x) => (
      <Input type="date" aria-label={`${t("Due")}: ${x.title}`} className={`w-40 ${x.status !== "done" && x.due_date && x.due_date < now ? "text-crit" : ""}`} defaultValue={x.due_date ?? ""} min={project.start_date} max={project.end_date}
        onBlur={(e) => { if (e.target.value !== (x.due_date ?? "")) void patch(x, { due_date: e.target.value || null }).catch(() => {}); }} />
    ) },
  ];

  const saveView = async (name: string) => {
    try {
      const r = await api<{ id: number }>("/admin/pages/views", { body: { database_id: db!.id, name, kind: view, config: cfg } });
      setNaming(null); page.reload(); setViewId(r.id);
    } catch (e: any) { notify(e.message, "err"); }
  };
  const updateView = async () => {
    try { await api(`/admin/pages/views/${saved!.id}`, { method: "PATCH", body: { kind: view, config: cfg } }); page.reload(); } catch (e: any) { notify(e.message, "err"); }
  };
  const dropView = async () => {
    try { await api(`/admin/pages/views/${saved!.id}`, { method: "DELETE" }); setViewId(null); setCfg(NO_FILTER); page.reload(); } catch (e: any) { notify(e.message, "err"); }
  };
  const set = (patch: Partial<Config>) => setCfg((c) => ({ ...c, ...patch }));
  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      {db && db.views.length > 0 && (
        <NativeSelect aria-label={t("Saved views")} className="w-44" value={viewId ?? ""} onChange={(e) => choose(e.target.value ? Number(e.target.value) : null)}>
          <option value="">{t("All tasks")}</option>
          {db.views.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </NativeSelect>
      )}
      <Input aria-label={t("Search tasks")} placeholder={t("Search tasks")} className="w-40" value={cfg.q} onChange={(e) => set({ q: e.target.value })} />
      <NativeSelect aria-label={t("Filter by owner")} className="w-40" value={cfg.owner} onChange={(e) => set({ owner: e.target.value })}>
        <option value="">{t("Any owner")}</option>
        <option value="none">{t("No owner")}</option>
        {options?.owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </NativeSelect>
      <NativeSelect aria-label={t("Filter by status")} className="w-36" value={cfg.status} onChange={(e) => set({ status: e.target.value })}>
        <option value="">{t("Any status")}</option>
        {COLUMNS.map((c) => <option key={c.id} value={c.id}>{t(c.label)}</option>)}
      </NativeSelect>
      <NativeSelect aria-label={t("Sort by")} className="w-36" value={cfg.sort} onChange={(e) => set({ sort: e.target.value as Config["sort"] })}>
        <option value="manual">{t("Added order")}</option>
        <option value="due">{t("Due date")}</option>
        <option value="title">{t("Name")}</option>
        <option value="status">{t("Status")}</option>
      </NativeSelect>
      {view === "table" && (
        <NativeSelect aria-label={t("Group by")} className="w-36" value={cfg.group} onChange={(e) => set({ group: e.target.value as Config["group"] })}>
          <option value="none">{t("No grouping")}</option>
          <option value="status">{t("Group by status")}</option>
          <option value="owner">{t("Group by owner")}</option>
        </NativeSelect>
      )}
      {db && naming === null && dirty && (
        <>
          {saved && <Btn size="sm" onClick={() => void updateView()}>{t("Update view")}</Btn>}
          <Btn size="sm" tone={saved ? "ghost" : "secondary"} onClick={() => setNaming("")}>{t("Save as view")}</Btn>
        </>
      )}
      {saved && !dirty && naming === null && <ConfirmBtn label={t("Delete view")} confirmLabel={t("Delete view")} icon="trash" onConfirm={() => void dropView()} />}
      {naming !== null && (
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (naming.trim()) void saveView(naming.trim()); }}>
          <Input autoFocus aria-label={t("View name")} placeholder={t("View name")} maxLength={60} className="w-40" value={naming} onChange={(e) => setNaming(e.target.value)} />
          <Btn size="sm" type="submit" tone="primary" disabled={!naming.trim()}>{t("Save")}</Btn>
          <Btn size="sm" tone="ghost" onClick={() => setNaming(null)}>{t("Cancel")}</Btn>
        </form>
      )}
    </div>
  );

  return (
    <section className="space-y-3">
      {node}
      <SectionTitle right={<Segmented label={t("View")} value={view} onChange={setView} options={[{ value: "table", label: t("Table") }, { value: "board", label: t("Board") }, { value: "calendar", label: t("Calendar") }, { value: "timeline", label: t("Timeline") }]} />}>
        {t("Tasks")} <span className="tnum text-xs font-normal text-muted">{rows.length}</span>{(time.data?.total_minutes ?? 0) > 0 && <span className="tnum ml-2 text-xs font-normal text-muted">{fmtMinutes(time.data!.total_minutes)} {t("logged")}</span>}
      </SectionTitle>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <Input aria-label={t("Add a task")} placeholder={t("Add a task, press Enter")} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        <Btn type="submit" loading={busy} disabled={!title.trim()}>{t("Add")}</Btn>
      </form>
      {everyTask.length > 0 && toolbar}
      {everyTask.length === 0 ? (
        <p className="text-sm text-muted">{t("No tasks yet. Type a name above and press Enter.")}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">{t("No task matches these filters.")}</p>
      ) : view === "table" ? (
        <div className="space-y-4">
          {groups.map((g) => (
            <div key={g.key} className="space-y-1.5">
              {g.label && <h4 className="px-1 text-xs font-medium text-ink2">{t(g.label)} <span className="tnum text-muted">{g.rows.length}</span></h4>}
              <DataTable columns={columns} rows={g.rows} getKey={(x) => x.id} />
            </div>
          ))}
        </div>
      ) : view === "timeline" ? (
        <Timeline<Task>
          items={rows}
          from={project.start_date}
          to={project.end_date}
          today={now}
          getId={(x) => x.id}
          getLabel={(x) => x.title}
          getStart={(x) => x.start_date ?? null}
          getEnd={(x) => x.due_date}
          barClass={(x) => (x.status === "done" ? "bg-good/60" : x.due_date && x.due_date < now ? "bg-crit/70" : x.status === "doing" || x.status === "review" ? "bg-[var(--accent)]" : "bg-ink2/40")}
          onOpen={open}
          onMove={(x, start, end) => patch(x, { start_date: x.start_date ? start : null, due_date: x.due_date ? end : null })}
        />
      ) : view === "calendar" ? (
        <MonthCalendar<Task>
          items={rows}
          today={now}
          start={project.start_date > now ? project.start_date.slice(0, 7) : undefined}
          getId={(x) => x.id}
          getDate={(x) => x.due_date}
          onMove={(x, ymd) => patch(x, { due_date: ymd })}
          renderChip={(x) => (
            <button type="button" onClick={() => open(x)} title={x.title} className={`block w-full truncate rounded-lg px-1.5 py-1 text-left text-[11px] leading-tight shadow-[var(--shadow-soft)] ${x.status === "done" ? "bg-surface text-muted line-through" : x.due_date && x.due_date < now ? "bg-surface text-crit" : "bg-surface text-ink"}`}>{x.title}</button>
          )}
        />
      ) : (
        <Kanban<Task>
          className="lg:grid-cols-4"
          columns={COLUMNS.map((c) => ({ ...c, label: t(c.label), empty: t("Empty") }))}
          items={rows}
          getId={(x) => x.id}
          getColumn={(x) => x.status}
          onMove={(x, to) => patch(x, { status: to })}
          renderCard={(x) => (
            <article className="rounded-2xl bg-surface shadow-[var(--shadow-soft)]">
              <button type="button" onClick={() => open(x)} className="block w-full p-3 text-left">
                <span className={`block text-sm font-medium ${x.status === "done" ? "text-muted line-through" : "text-ink"}`}>{x.title}</span>
                {(x.owner_name ?? x.assignee) && <span className="mt-0.5 block text-xs text-ink2">{x.owner_name ?? x.assignee}</span>}
                {x.due_date && <span className={`tnum mt-0.5 block text-xs ${x.status !== "done" && x.due_date < now ? "font-semibold text-crit" : "text-ink2"}`}>{t(x.status !== "done" && x.due_date < now ? "Late, " : "Due ")}{shortDay(x.due_date)}</span>}
              </button>
            </article>
          )}
        />
      )}
      {draft && <TaskSheet body={draft.id !== null ? <div className="space-y-5"><TimeBox taskId={draft.id} onChange={refresh} /><TaskDocument key={draft.id} taskId={draft.id} /></div> : undefined} draft={draft} clients={[{ id: project.client_id, name: project.client_name }]} options={options} onClose={() => setDraft(null)} onSaved={() => { setDraft(null); refresh(); }} />}
    </section>
  );
}
