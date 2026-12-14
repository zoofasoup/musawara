// The tasks of one project as a database with two views (audit roadmap PR 4 + 5): a Table you can type into and a Board you can drag.
// Same rows either way; "Add a task" takes a title and Enter, so five tasks cost five Enter presses. Tapping a name opens the task sheet.
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { DataTable, type Column } from "../../components/DataTable";
import { Kanban } from "../../components/Kanban";
import { Segmented } from "../../components/Segmented";
import { CardSkeleton, ErrorState, SectionTitle } from "../../components/ui";
import { Btn, useNotify } from "../../components/kit";
import { useT } from "../../context/LangContext";
import { api, useApi } from "../../lib/api";
import { TaskDocument } from "../../components/BlockEditor/PageDocument";
import { COLUMNS, TaskSheet, type Draft, type Task } from "../Board";
import { shortDay, type Options, type Project } from "./shared";

const todayJakarta = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

export function TaskDatabase({ project, options, onChange }: { project: Project; options?: Options; onChange: () => void }) {
  const t = useT();
  const all = useApi<{ tasks: Task[] }>(`/admin/tasks?client_id=${project.client_id}`);
  const [view, setView] = useState<"table" | "board">("table");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const { notify, node } = useNotify();
  if (all.error) return <ErrorState message={all.error} onRetry={all.reload} />;
  if (!all.data) return <CardSkeleton lines={3} />;
  const rows = all.data.tasks.filter((x) => x.project_id === project.id);
  const now = todayJakarta();
  const refresh = () => { all.reload(); onChange(); };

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
  const open = (x: Task) => setDraft({ id: x.id, client_id: String(x.client_id), title: x.title, status: x.status, owner: x.owner_user_id ? String(x.owner_user_id) : "", due_date: x.due_date ?? "", project: String(project.id) });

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
    { key: "due", header: "Due", hideBelow: "md", cell: (x) => (
      <Input type="date" aria-label={`${t("Due")}: ${x.title}`} className={`w-40 ${x.status !== "done" && x.due_date && x.due_date < now ? "text-crit" : ""}`} defaultValue={x.due_date ?? ""} min={project.start_date} max={project.end_date}
        onBlur={(e) => { if (e.target.value !== (x.due_date ?? "")) void patch(x, { due_date: e.target.value || null }).catch(() => {}); }} />
    ) },
  ];

  return (
    <section className="space-y-3">
      {node}
      <SectionTitle right={<Segmented label={t("View")} value={view} onChange={setView} options={[{ value: "table", label: t("Table") }, { value: "board", label: t("Board") }]} />}>
        {t("Tasks")} <span className="tnum text-xs font-normal text-muted">{rows.length}</span>
      </SectionTitle>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <Input aria-label={t("Add a task")} placeholder={t("Add a task, press Enter")} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        <Btn type="submit" loading={busy} disabled={!title.trim()}>{t("Add")}</Btn>
      </form>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{t("No tasks yet. Type a name above and press Enter.")}</p>
      ) : view === "table" ? (
        <DataTable columns={columns} rows={rows} getKey={(x) => x.id} />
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
      {draft && <TaskSheet body={draft.id !== null ? <TaskDocument key={draft.id} taskId={draft.id} /> : undefined} draft={draft} clients={[{ id: project.client_id, name: project.client_name }]} options={options} onClose={() => setDraft(null)} onSaved={() => { setDraft(null); refresh(); }} />}
    </section>
  );
}
