// My tasks, Board view (audit 2026-12-12, PR 10): team tasks in four status columns on the shared Kanban. Drag a card to move it,
// tap it to edit everything in a sheet (title, status, owner, due date, project) or delete it. New tasks use the same sheet.
// Mine by default; Everyone shows the whole team's tasks for the clients this person can reach.

import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { Callout } from "../components/Callout";
import { ClientFilter } from "../components/ClientFilter";
import { FormField } from "../components/FormField";
import { Kanban } from "../components/Kanban";
import { PageHeader } from "../components/PageHeader";
import { Segmented } from "../components/Segmented";
import { TasksNav } from "../components/TasksNav";
import { useAuth } from "../context/AuthContext";
import { useT } from "../context/LangContext";
import { useClientScope } from "../context/ClientScope";
import { useState } from "react";
import { api, useApi } from "../lib/api";
import { CardSkeleton, ErrorState } from "../components/ui";
import { Btn, ConfirmBtn, Empty, Sheet, useNotify } from "../components/kit";
import { ProjectChip, shortDay, type Options } from "./projects/shared";

export type Task = { id: number; client_id: number; client_name: string; title: string; status: string; assignee: string | null; due_date: string | null; start_date?: string | null; project_id: number | null; project_title: string | null; owner_user_id: number | null; owner_name: string | null };
export type Draft = { id: number | null; client_id: string; title: string; status: string; owner: string; due_date: string; start_date?: string; project: string };

export const COLUMNS = [
  { id: "todo", label: "To do", color: "bg-muted" },
  { id: "doing", label: "In progress", color: "bg-[var(--accent)]" },
  { id: "review", label: "In review", color: "bg-warn" },
  { id: "done", label: "Done", color: "bg-good" },
];

const todayJakarta = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

export function Board() {
  const { user } = useAuth();
  const t = useT();
  const { clientId: scopeId, clients } = useClientScope();
  const tasks = useApi<{ tasks: Task[] }>(`/admin/tasks${scopeId ? `?client_id=${scopeId}` : ""}`);
  const options = useApi<Options>("/admin/plan/projects/options");
  const [who, setWho] = useState<"mine" | "all">("mine");
  const [draft, setDraft] = useState<Draft | null>(null);
  const { notify, node } = useNotify();

  if (tasks.error) return <ErrorState message={tasks.error} onRetry={tasks.reload} />;
  const all = tasks.data?.tasks ?? [];
  const list = who === "mine" ? all.filter((x) => x.owner_user_id === user?.id) : all;
  const now = todayJakarta();

  const open = (x: Task) => setDraft({ id: x.id, client_id: String(x.client_id), title: x.title, status: x.status, owner: x.owner_user_id ? String(x.owner_user_id) : "", due_date: x.due_date ?? "", project: x.project_id ? String(x.project_id) : "" });
  const create = (status = "todo") => setDraft({ id: null, client_id: scopeId ? String(scopeId) : "", title: "", status, owner: user ? String(user.id) : "", due_date: "", project: "" });

  const move = async (task: Task, to: string) => {
    try {
      await api(`/admin/tasks/${task.id}`, { method: "PUT", body: { status: to } });
      tasks.reload();
    } catch (e: any) {
      notify(e.message, "err");
      throw e; // the board puts the card back
    }
  };

  return (
    <div className="space-y-4">
      {node}
      <TasksNav />
      <PageHeader
        title="My tasks"
        subtitle="Team tasks by status. Drag a card to move it, tap it to edit."
        actions={<><ClientFilter /><Btn tone="primary" icon="plus" onClick={() => create()}>Add task</Btn></>}
      />
      <Segmented label="Whose tasks" value={who} onChange={setWho} options={[{ value: "mine", label: "Mine" }, { value: "all", label: "Everyone" }]} />

      {tasks.loading && !tasks.data ? (
        <CardSkeleton lines={5} />
      ) : list.length === 0 ? (
        <Empty
          icon="board"
          title={who === "mine" ? "No tasks of yours" : scopeId ? "No tasks for this client" : "No tasks yet"}
          hint={who === "mine" ? "Tasks show here when you are their owner. Switch to Everyone to see the team's." : "Add the first one."}
          action={<Btn onClick={() => create()} icon="plus">Add task</Btn>}
        />
      ) : (
        <Kanban<Task>
          className="lg:grid-cols-4"
          columns={COLUMNS.map((c) => ({ ...c, label: t(c.label), empty: t("Empty"), onAdd: () => create(c.id) }))}
          items={list}
          getId={(x) => x.id}
          getColumn={(x) => x.status}
          onMove={move}
          renderCard={(task) => {
            const late = task.status !== "done" && !!task.due_date && task.due_date < now;
            return (
              <article className="rounded-2xl bg-surface shadow-[var(--shadow-soft)]">
                <button type="button" onClick={() => open(task)} className="block w-full p-3 text-left">
                  <span className={`block text-sm font-medium ${task.status === "done" ? "text-muted line-through" : "text-ink"}`}>{task.title}</span>
                  <span className="mt-0.5 block text-xs text-ink2">
                    {task.client_name}
                    {task.owner_name ?? task.assignee ? ` · ${task.owner_name ?? task.assignee}` : ""}
                  </span>
                  {task.due_date && <span className={`tnum mt-0.5 block text-xs ${late ? "font-semibold text-crit" : "text-ink2"}`}>{t(late ? "Late, " : "Due ")}{shortDay(task.due_date)}</span>}
                </button>
                {/* a link must not sit inside the card's button (invalid HTML, ambiguous tap) */}
                {task.project_id != null && <div className="px-3 pb-3"><ProjectChip id={task.project_id} title={task.project_title} /></div>}
              </article>
            );
          }}
        />
      )}

      {draft && (
        <TaskSheet
          draft={draft}
          clients={clients}
          options={options.data}
          onClose={() => setDraft(null)}
          onSaved={() => { setDraft(null); tasks.reload(); }}
        />
      )}
    </div>
  );
}

export function TaskSheet({ draft, clients, options, onClose, onSaved, body }: { body?: React.ReactNode; draft: Draft; clients: Array<{ id: number; name: string }>; options?: Options; onClose: () => void; onSaved: () => void }) {
  const [d, setD] = useState(draft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const projects = options?.projects.filter((p) => String(p.client_id) === d.client_id) ?? [];

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(undefined);
    try {
      await fn();
      onSaved();
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      title: d.title,
      status: d.status,
      due_date: d.due_date || null,
      ...(d.start_date !== undefined ? { start_date: d.start_date || null } : {}),
      project_id: d.project ? Number(d.project) : null,
      owner_user_id: d.owner ? Number(d.owner) : null,
    };
    void run(() => d.id === null
      ? api("/admin/tasks", { body: { ...body, client_id: Number(d.client_id) } })
      : api(`/admin/tasks/${d.id}`, { method: "PUT", body }));
  };

  return (
    <Sheet title={d.id === null ? "New task" : "Edit task"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <FormField label="Client">
          {/* A task stays with its client; to move it, delete it and add it again. */}
          <NativeSelect required disabled={d.id !== null} value={d.client_id} onChange={(e) => set({ client_id: e.target.value, project: "" })} className="w-full">
            <option value="">Choose a client</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NativeSelect>
        </FormField>
        <FormField label="Task">
          <Input required maxLength={200} value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="What needs doing" className="w-full" />
        </FormField>
        <FormField label="Status">
          <NativeSelect value={d.status} onChange={(e) => set({ status: e.target.value })} className="w-full">
            {COLUMNS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </NativeSelect>
        </FormField>
        <FormField label="Owner">
          <NativeSelect value={d.owner} onChange={(e) => set({ owner: e.target.value })} className="w-full">
            <option value="">No owner</option>
            {options?.owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </NativeSelect>
        </FormField>
        {d.start_date !== undefined && (
          <FormField label="Start date">
            <Input type="date" value={d.start_date} max={d.due_date || undefined} onChange={(e) => set({ start_date: e.target.value })} className="w-full" />
          </FormField>
        )}
        <FormField label="Due date">
          <Input type="date" value={d.due_date} onChange={(e) => set({ due_date: e.target.value })} className="w-full" />
        </FormField>
        <FormField label="Project">
          <NativeSelect value={d.project} onChange={(e) => set({ project: e.target.value })} className="w-full">
            <option value="">No project</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </NativeSelect>
        </FormField>
        {error && <Callout tone="crit" compact>{error}</Callout>}
        <div className="flex flex-wrap items-center gap-2">
          <Btn tone="primary" type="submit" loading={busy}>{d.id === null ? "Add task" : "Save"}</Btn>
          {d.id !== null && (
            <ConfirmBtn label="Delete" confirmLabel="Delete task" icon="trash" onConfirm={() => void run(() => api(`/admin/tasks/${d.id}`, { method: "DELETE" }))} />
          )}
        </div>
      </form>
      {body && <div className="mt-5 border-t border-border/70 pt-4">{body}</div>}
    </Sheet>
  );
}
