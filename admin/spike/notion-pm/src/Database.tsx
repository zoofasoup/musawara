// Spike: one data source (a project's tasks), two views (Table, Board), Notion style. Every cell edits in place and saves to the
// existing worker routes (PUT /api/admin/tasks/:id). Table = TanStack Table (already in the app), Board = our Kanban (dnd-kit).
import { useMemo, useRef, useState } from "react";
import { flexRender, useTable, type ColumnDef, type SortingState } from "@tanstack/react-table";
import { dataGridFeatures } from "@/components/reui/data-grid/data-grid";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Kanban } from "@/components/Kanban";
import { Pill } from "@/components/kit";
import { api } from "@/lib/api";

export type Task = { id: number; client_id: number; title: string; status: string; due_date: string | null; owner_user_id: number | null; owner_name: string | null; project_id: number | null };
export type Person = { id: number; name: string };
export const STATUS = [
  { id: "todo", label: "To do", tone: "neutral", color: "bg-muted" },
  { id: "doing", label: "Dikerjakan", tone: "info", color: "bg-chart-1" },
  { id: "review", label: "Review", tone: "warn", color: "bg-warn" },
  { id: "done", label: "Selesai", tone: "good", color: "bg-good" },
] as const;

type Props = { tasks: Task[]; people: Person[]; onChange: (t: Task) => void; onAdd: (title: string) => Promise<void>; onOpen: (t: Task) => void };

export function useSave(onChange: (t: Task) => void) {
  return async (t: Task, patch: Partial<Task>) => {
    onChange({ ...t, ...patch }); // optimistic; the server answer replaces it
    const r = await api<{ task: Task }>(`/admin/tasks/${t.id}`, { method: "PUT", body: patch });
    onChange({ ...t, ...r.task, owner_name: t.owner_name });
  };
}


export function TableView({ tasks, people, onChange, onAdd, onOpen }: Props) {
  const save = useSave(onChange);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [draft, setDraft] = useState("");
  const addRef = useRef<HTMLInputElement>(null);
  const columns = useMemo<ColumnDef<any, Task>[]>(() => [
    { accessorKey: "title",
      header: "Nama",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Input className="w-full" aria-label="Nama task" defaultValue={row.original.title} key={row.original.title}
            onBlur={(e) => e.target.value.trim() && e.target.value !== row.original.title && void save(row.original, { title: e.target.value.trim() })} />
          <button type="button" onClick={() => onOpen(row.original)} className="shrink-0 rounded-full px-2 py-1 text-xs text-ink2 hover:bg-surface2" aria-label={`Buka ${row.original.title}`}>Buka</button>
        </div>
      ),
    },
    { accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <NativeSelect aria-label="Status" value={row.original.status} onChange={(e) => void save(row.original, { status: e.target.value })}>
          {STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </NativeSelect>
      ),
    },
    { accessorKey: "owner_user_id",
      header: "PIC",
      cell: ({ row }) => (
        <NativeSelect aria-label="PIC" value={row.original.owner_user_id ?? ""} onChange={(e) => {
          const id = e.target.value ? Number(e.target.value) : null;
          void save({ ...row.original, owner_name: people.find((p) => p.id === id)?.name ?? null }, { owner_user_id: id });
        }}>
          <option value="">–</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </NativeSelect>
      ),
    },
    { accessorKey: "due_date",
      header: "Tenggat",
      cell: ({ row }) => <Input type="date" aria-label="Tenggat" value={row.original.due_date ?? ""} onChange={(e) => void save(row.original, { due_date: e.target.value || null })} />,
    },
  ], [people]);
  const table = useTable({ features: dataGridFeatures, data: tasks, columns, state: { sorting }, onSortingChange: setSorting, getRowId: (r: Task) => String(r.id) } as any);

  return (
    <div className="overflow-x-auto rounded-2xl bg-surface shadow-[var(--shadow-soft)]">
      <table className="w-full min-w-[40rem] text-sm">
        <thead>
          {table.getHeaderGroups().map((g) => (
            <tr key={g.id} className="border-b border-border text-left text-xs text-muted">
              {g.headers.map((h) => (
                <th key={h.id} className="px-3 py-2 font-medium">
                  <button type="button" onClick={h.column.getToggleSortingHandler()} className="hover:text-ink">
                    {flexRender(h.column.columnDef.header, h.getContext())}{{ asc: " ↑", desc: " ↓" }[h.column.getIsSorted() as string] ?? ""}
                  </button>
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((r) => (
            <tr key={r.id} className="border-b border-border/60 last:border-0">
              {r.getVisibleCells().map((c) => <td key={c.id} className="px-2 py-1.5">{flexRender(c.column.columnDef.cell, c.getContext())}</td>)}
            </tr>
          ))}
          <tr>
            <td colSpan={4} className="px-2 py-1.5">
              {/* Enter adds the row and keeps the cursor here, so five tasks are five lines of typing. */}
              <Input ref={addRef} className="w-full" aria-label="Task baru" placeholder="+ Task baru, tekan Enter" value={draft} onChange={(e) => setDraft(e.target.value)}
                onKeyDown={async (e) => { if (e.key === "Enter" && draft.trim()) { const t = draft.trim(); setDraft(""); await onAdd(t); addRef.current?.focus(); } }} />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function BoardView({ tasks, onChange, onOpen }: Props) {
  const save = useSave(onChange);
  return (
    <Kanban
      className="lg:!grid-cols-4"
      columns={STATUS.map((s) => ({ id: s.id, label: s.label, color: s.color }))}
      items={tasks}
      getId={(t) => t.id}
      getColumn={(t) => t.status}
      onMove={(t, to) => save(t, { status: to })}
      renderCard={(t) => (
        <div className="space-y-1 rounded-2xl bg-surface p-3 shadow-[var(--shadow-soft)]" onDoubleClick={() => onOpen(t)}>
          <p className="text-sm font-medium text-ink">{t.title}</p>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink2">
            {t.owner_name && <span>{t.owner_name}</span>}
            {t.due_date && <Pill tone="neutral" size="sm">{t.due_date}</Pill>}
          </p>
        </div>
      )}
    />
  );
}
