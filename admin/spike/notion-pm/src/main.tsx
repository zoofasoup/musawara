// Spike page: one project as a Notion-style page. Title and properties, the block editor (saved to the project's notes),
// then its tasks as a database with a Table and a Board view, and a side peek per task. Data: the local audit app's worker API.
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { api } from "@/lib/api";
import { Segmented } from "@/components/Segmented";
import { Btn, Pill, Sheet } from "@/components/kit";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { BlockEditor } from "./Editor";
import { BoardView, STATUS, TableView, useSave, type Person, type Task } from "./Database";

type Project = { id: number; client_id: number; client_name: string; title: string; start_date: string; end_date: string; owner_name: string | null; notes: string };
const PROJECT_ID = Number(new URLSearchParams(location.search).get("project") ?? 1);

function Peek({ task, people, onChange, onClose }: { task: Task; people: Person[]; onChange: (t: Task) => void; onClose: () => void }) {
  const save = useSave(onChange);
  return (
    <Sheet title={task.title} onClose={onClose}>
      <dl className="grid grid-cols-[7rem_1fr] items-center gap-2 text-sm">
        <dt className="text-muted">Status</dt>
        <dd><NativeSelect aria-label="Status" value={task.status} onChange={(e) => void save(task, { status: e.target.value })}>{STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</NativeSelect></dd>
        <dt className="text-muted">PIC</dt>
        <dd><NativeSelect aria-label="PIC" value={task.owner_user_id ?? ""} onChange={(e) => { const id = e.target.value ? Number(e.target.value) : null; void save({ ...task, owner_name: people.find((p) => p.id === id)?.name ?? null }, { owner_user_id: id }); }}>
          <option value="">–</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</NativeSelect></dd>
        <dt className="text-muted">Tenggat</dt>
        <dd><Input type="date" aria-label="Tenggat" value={task.due_date ?? ""} onChange={(e) => void save(task, { due_date: e.target.value || null })} /></dd>
      </dl>
      <p className="mt-4 text-xs text-muted">Isi halaman per task (editor blok) butuh tabel dokumen baru (lihat model data B4); belum ada di spike ini.</p>
    </Sheet>
  );
}

function App() {
  const [project, setProject] = useState<Project>();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [view, setView] = useState<"table" | "board">("table");
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    Promise.all([
      api<{ project: Project }>(`/admin/plan/projects/${PROJECT_ID}`),
      api<{ tasks: Task[] }>(`/admin/tasks`),
      api<{ owners: Person[] }>(`/admin/plan/projects/options`),
    ]).then(([p, t, o]) => { setProject(p.project); setTasks(t.tasks.filter((x) => x.project_id === PROJECT_ID)); setPeople(o.owners); })
      .catch((e) => setError(`${e.message}. Masuk dulu di http://localhost:5181/admin/ (app audit lokal).`));
  }, []);

  if (error) return <p className="p-6 text-sm text-crit">{error}</p>;
  if (!project) return <p className="p-6 text-sm text-muted">Memuat…</p>;
  const replace = (t: Task) => setTasks((all) => all.map((x) => (x.id === t.id ? t : x)));
  const add = async (title: string) => {
    const r = await api<{ task: Task }>("/admin/tasks", { body: { client_id: project.client_id, title, project_id: project.id } });
    setTasks((all) => [...all, { ...r.task, owner_name: null }]);
  };
  const props = { tasks, people, onChange: replace, onAdd: add, onOpen: (t: Task) => setOpen(t.id) };
  const peek = tasks.find((t) => t.id === open);

  return (
    <div className="min-h-screen bg-bg">
      <main className="max-w-5xl space-y-6 p-4 sm:p-8">
        <nav aria-label="Breadcrumb" className="text-xs text-muted">Proyek › {project.client_name} › {project.title}</nav>
        <header className="space-y-2">
          <h1 className="text-3xl font-bold text-ink">{project.title}</h1>
          <p className="flex flex-wrap items-center gap-2 text-sm text-ink2">
            <Pill tone="accent">{project.client_name}</Pill><span>{project.start_date} → {project.end_date}</span><span>PIC: {project.owner_name ?? "–"}</span>
          </p>
        </header>
        <section aria-label="Catatan proyek">
          <BlockEditor initial={project.notes} onSave={(doc) => api(`/admin/plan/projects/${project.id}`, { method: "PATCH", body: { notes: doc } })} />
        </section>
        <section className="space-y-3" aria-label="Task proyek">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-ink">Task <span className="tnum text-sm font-normal text-muted">{tasks.length}</span></h2>
            <Segmented label="Tampilan" value={view} onChange={setView} options={[{ value: "table", label: "Tabel" }, { value: "board", label: "Board" }]} />
          </div>
          {view === "table" ? <TableView {...props} /> : <BoardView {...props} />}
          <Btn tone="ghost" size="sm" onClick={() => location.reload()}>Muat ulang (cek tersimpan)</Btn>
        </section>
      </main>
      {peek && <Peek task={peek} people={people} onChange={replace} onClose={() => setOpen(null)} />}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
