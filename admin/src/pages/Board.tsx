// Project board across all clients. Admin only. Four status panels; a task moves
// by changing its status select (no drag and drop).

import { NativeSelect } from "@/components/ui/native-select";
import { Callout } from "../components/Callout";
import { Input } from "@/components/ui/input";
import { ClientFilter } from "../components/ClientFilter";
import { PageHeader } from "../components/PageHeader";
import { TasksNav } from "../components/TasksNav";
import { useClientScope } from "../context/ClientScope";
import { useState } from "react";
import { api, useApi } from "../lib/api";
import { CardSkeleton, ErrorState, SectionTitle } from "../components/ui";
import { Btn, ConfirmBtn, Empty } from "../components/kit";
import { ProjectChip, type Options } from "./projects/shared";

type Task = { id: number; client_id: number; client_name: string; title: string; status: string; assignee: string | null; due_date: string | null; project_id: number | null; project_title: string | null; owner_user_id: number | null; owner_name: string | null };

const COLUMNS = [
  { key: "todo", label: "To do" },
  { key: "doing", label: "In progress" },
  { key: "review", label: "In review" },
  { key: "done", label: "Done" },
];


function today() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

export function Board() {
  const { clientId: scopeId, clients: scopeClients } = useClientScope();
  const clientFilter = scopeId ? String(scopeId) : "";
  const clients = { data: { clients: scopeClients } };
  const tasks = useApi<{ tasks: Task[] }>(`/admin/tasks${clientFilter ? `?client_id=${clientFilter}` : ""}`);
  const [form, setForm] = useState({ client_id: "", title: "", owner: "", due_date: "", project: "" });
  const options = useApi<Options>("/admin/plan/projects/options");
  const [error, setError] = useState<string>();

  async function act(fn: () => Promise<unknown>) {
    setError(undefined);
    try {
      await fn();
      tasks.reload();
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    await act(async () => {
      await api("/admin/tasks", {
        body: {
          client_id: Number(form.client_id),
          title: form.title,
          due_date: form.due_date || null,
          project_id: form.project ? Number(form.project) : null,
          ...(form.owner ? { owner_user_id: Number(form.owner) } : {}),
        },
      });
      setForm({ ...form, title: "", owner: "", due_date: "", project: "" });
    });
  }

  if (tasks.error) return <ErrorState message={tasks.error} onRetry={tasks.reload} />;

  const list = tasks.data?.tasks ?? [];
  const now = today();

  return (
    <div className="space-y-6">
      <TasksNav />
      <PageHeader title="Tasks" subtitle="Tasks across clients, in four columns." actions={<ClientFilter />} />

      <form onSubmit={add} className="flex flex-wrap gap-2">
        <NativeSelect required value={form.client_id || clientFilter} onChange={(e) => setForm({ ...form, client_id: e.target.value })} aria-label="Client">
          <option value="">Client</option>
          {clients.data?.clients.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </NativeSelect>
        <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="New task" aria-label="Task title" className="w-full sm:w-auto sm:flex-[2]" />
        <NativeSelect value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} aria-label="Owner">
          <option value="">Owner</option>
          {options.data?.owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </NativeSelect>
        <NativeSelect value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })} aria-label="Project">
          <option value="">No project</option>
          {options.data?.projects.filter((p) => String(p.client_id) === (form.client_id || clientFilter)).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </NativeSelect>
        <Input className="w-auto" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} aria-label="Due date" />
        <Btn tone="secondary" type="submit">Add task</Btn>
      </form>
      {error && <Callout tone="crit" compact>{error}</Callout>}

      {tasks.loading && !tasks.data ? (
        <CardSkeleton lines={5} />
      ) : list.length === 0 ? (
        <Empty title={clientFilter ? "No tasks for this client" : "No tasks yet"} hint={clientFilter ? "Add one above." : "Add the first one above."} />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const items = list.filter((t) => t.status === col.key);
            return (
              <div key={col.key}>
                <SectionTitle right={<span className="tnum text-xs text-muted">{items.length}</span>}>{col.label}</SectionTitle>
                <div className="space-y-2">
                  {items.map((t) => (
                    <div key={t.id} className="rounded-2xl bg-surface shadow-[var(--shadow-soft)] p-3">
                      <p className="text-sm font-medium text-ink">{t.title}</p>
                      <p className="mt-0.5 text-xs text-ink2">
                        {t.client_name}
                        {t.owner_name ?? t.assignee ? ` · ${t.owner_name ?? t.assignee}` : ""}
                      </p>
                      <ProjectChip id={t.project_id} title={t.project_title} />
                      {t.due_date && (
                        <p className={`tnum mt-0.5 text-xs ${t.status !== "done" && t.due_date < now ? "text-crit" : "text-ink2"}`}>
                          Due {t.due_date}
                        </p>
                      )}
                      <div className="mt-2 flex items-center gap-2">
                        <NativeSelect
                          value={t.status}
                          onChange={(e) => act(() => api(`/admin/tasks/${t.id}`, { method: "PUT", body: { status: e.target.value } }))}
                          className="flex-1 text-xs"
                          aria-label={`Status of ${t.title}`}
                        >
                          {COLUMNS.map((c) => (
                            <option key={c.key} value={c.key}>{c.label}</option>
                          ))}
                        </NativeSelect>
                        <ConfirmBtn
                          label="Delete"
                          confirmLabel="Delete task"
                          icon="trash"
                          onConfirm={() => void act(() => api(`/admin/tasks/${t.id}`, { method: "DELETE" }))}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
