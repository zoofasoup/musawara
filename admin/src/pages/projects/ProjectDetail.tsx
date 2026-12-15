// One big project: how it is doing and why, then its items in three groups (late, open, done). Add a new item or attach ones that
// already exist. Nothing here moves a date by itself.
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "@/lib/icons";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/ui/native-select";
import { Segmented } from "../../components/Segmented";
import { Callout } from "../../components/Callout";
import { PageHeader } from "../../components/PageHeader";
import { CardSkeleton, ErrorState, SectionTitle } from "../../components/ui";
import { Btn, Empty, Nested, RowList, Sheet, useNotify } from "../../components/kit";
import { api, useApi } from "../../lib/api";
import { HealthPill, ProgressBar, range, shortDay, type Item, type Options, type Project, type Verdict } from "./shared";
import { ItemRow } from "./ItemRow";
import { fmtNum, fmtRp } from "../../lib/format";
import { useAuth } from "../../context/AuthContext";
import { TaskDatabase } from "./TaskDatabase";
import { ProjectDocument } from "../../components/BlockEditor/PageDocument";
import { ProjectSheet } from "./ProjectSheet";

type Detail = { today: string; project: Project; verdict: Verdict; items: Item[]; outside: number };

type Results = { from: string; to: string; started: boolean; ad_spend?: number; leads?: number; purchases?: number; purchase_value?: number; roas?: number | null; cpl?: number | null };

/** "Spend & results": what the brand's ads did over this project's dates. Hidden for roles that do not see ad numbers. */
function ProjectResults({ project }: { project: Project }) {
  const res = useApi<Results>(`/admin/plan/projects/${project.id}/results`);
  if (!res.data || res.error || !res.data.started) return null;
  const r = res.data;
  return (
    <Nested title="Spend & results">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([["Ad spend", fmtRp(r.ad_spend)], ["Leads", fmtNum(r.leads)], ["Sales", fmtRp(r.purchase_value)], ["ROAS", r.roas == null ? "–" : `${fmtNum(r.roas, 1)}x`]] as const).map(([k, v]) => (
          <div key={k}><p className="text-xs text-muted">{k}</p><p className="tnum text-lg font-semibold text-ink">{v}</p></div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">{shortDay(r.from)} to {shortDay(r.to)}. Same numbers as the client's Overview for these dates.</p>
    </Nested>
  );
}

function SaveTemplate({ project, onClose }: { project: Project; onClose: () => void }) {
  const [title, setTitle] = useState(project.title);
  const [kind, setKind] = useState("ads");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const { notify, node } = useNotify();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api<{ tasks: number }>("/admin/templates/from-project", { body: { project_id: project.id, title, template_kind: kind } });
      notify(`Template saved with ${r.tasks} tasks.`);
      onClose();
    } catch (err: any) { setError(err.message); setBusy(false); }
  }
  return (
    <Sheet title="Save as template" onClose={onClose}>
      {node}
      <form onSubmit={save} className="space-y-3">
        <p className="text-xs text-muted">The page text and the tasks are copied. Task due dates become days after the project's start.</p>
        <Input required aria-label="Template name" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        <NativeSelect aria-label="Service" className="w-full" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="ads">Ads</option><option value="content">Content</option><option value="onboarding">Onboarding</option>
        </NativeSelect>
        {error && <Callout tone="crit" compact>{error}</Callout>}
        <Btn type="submit" tone="primary" loading={busy} disabled={!title.trim()}>Save template</Btn>
      </form>
    </Sheet>
  );
}

function AddItem({ project, onClose, onDone }: { project: Project; onClose: () => void; onDone: () => void }) {
  const options = useApi<Options>("/admin/plan/projects/options");
  const [kind, setKind] = useState<"task" | "card">("task");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [owner, setOwner] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      if (kind === "task") {
        await api("/admin/tasks", { body: { client_id: project.client_id, title, due_date: date || null, project_id: project.id, ...(owner ? { owner_user_id: Number(owner) } : {}) } });
      } else {
        const r = await api<{ card: { id: number } }>("/admin/plan/cards", { body: { client_id: project.client_id, title, planned_date: date || null, owner_user_id: owner ? Number(owner) : null } });
        await api(`/admin/plan/projects/${project.id}/link`, { body: { cards: [r.card.id] } });
      }
      onDone();
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Sheet title="Add item" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <Segmented label="Kind of item" fill value={kind} onChange={setKind} options={[{ value: "task", label: "Task" }, { value: "card", label: "Content" }]} />
        <Input required aria-label="Title" maxLength={200} placeholder={kind === "task" ? "Design the poster" : "Reel: story from a mother"} value={title} onChange={(e) => setTitle(e.target.value)} />
        <Input type="date" aria-label="Date" value={date} min={project.start_date} max={project.end_date} onChange={(e) => setDate(e.target.value)} />
        <NativeSelect aria-label="Owner" className="w-full" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="">No owner yet</option>
          {options.data?.owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </NativeSelect>
        {error && <Callout tone="crit" compact>{error}</Callout>}
        <Btn type="submit" tone="primary" loading={busy} disabled={!title.trim()}>Add</Btn>
      </form>
    </Sheet>
  );
}

function LinkExisting({ project, onClose, onDone }: { project: Project; onClose: () => void; onDone: () => void }) {
  const data = useApi<{ items: Item[] }>(`/admin/plan/projects/${project.id}/suggest`);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [error, setError] = useState<string>();
  const items = data.data?.items ?? [];
  const key = (i: Item) => `${i.kind}:${i.id}`;
  const chosen = picked ?? new Set(items.filter((i) => i.match).map(key)); // campaign matches start ticked; you confirm
  const toggle = (k: string) => { const s = new Set(chosen); if (s.has(k)) s.delete(k); else s.add(k); setPicked(s); };

  async function attach() {
    const ids = (kind: string) => items.filter((i) => i.kind === kind && chosen.has(key(i))).map((i) => i.id);
    try {
      await api(`/admin/plan/projects/${project.id}/link`, { body: { cards: ids("card"), tasks: ids("task") } });
      onDone();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <Sheet title="Attach existing items" onClose={onClose}>
      <div className="space-y-3">
        <p className="text-xs text-muted">Unattached content and tasks of this brand that are dated inside the project, have no date, or whose campaign matches its name.</p>
        {data.loading && !data.data ? <CardSkeleton lines={4} /> : items.length === 0 ? <Empty compact title="Nothing to attach" hint="Everything that fits is already in a project." /> : (
          <RowList>
            {items.map((i) => (
              <li key={key(i)} className="flex items-center gap-3 p-3">
                <Checkbox checked={chosen.has(key(i))} onCheckedChange={() => toggle(key(i))} aria-label={`Attach ${i.title}`} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ink">{i.title}</p>
                  <p className="text-xs text-muted">{i.kind === "card" ? "Content" : "Task"}{i.date ? ` · ${shortDay(i.date)}` : " · no date"}{i.match ? " · campaign matches" : ""}</p>
                </div>
              </li>
            ))}
          </RowList>
        )}
        {error && <Callout tone="crit" compact>{error}</Callout>}
        <Btn tone="primary" disabled={chosen.size === 0} onClick={() => void attach()}>Attach {chosen.size}</Btn>
      </div>
    </Sheet>
  );
}

export function ProjectDetail() {
  const { id } = useParams();
  const data = useApi<Detail>(`/admin/plan/projects/${id}`);
  const { user } = useAuth();
  const options = useApi<Options>("/admin/plan/projects/options");
  const [sheet, setSheet] = useState<"add" | "link" | "edit" | "template" | null>(null);
  const [showDone, setShowDone] = useState(false);
  const navigate = useNavigate();
  const { notify, node } = useNotify();

  if (data.error) return <ErrorState message={data.error} onRetry={data.reload} />;
  if (!data.data) return <CardSkeleton lines={6} />;
  const { project: p, verdict: v, items, outside } = data.data;
  const done = () => { setSheet(null); data.reload(); };

  const act = async (fn: () => Promise<unknown>) => { try { await fn(); data.reload(); } catch (e: any) { notify(e.message, "err"); } };
  const action = (i: Item) => (
    <span className="flex items-center gap-1">
      {i.kind === "task" && !i.done && <Btn size="sm" onClick={() => void act(() => api(`/admin/tasks/${i.id}`, { method: "PUT", body: { status: "done" } }))}>Done</Btn>}
      {i.kind === "card" && <Link to="/planning" className="inline-flex min-h-11 md:min-h-8 items-center px-2 text-xs text-ink2 underline">Open in Content Plan</Link>}
      <Btn tone="ghost" size="sm" onClick={() => void act(() => api(`/admin/plan/projects/${p.id}/unlink`, { body: { [i.kind === "card" ? "cards" : "tasks"]: [i.id] } }))}>Detach</Btn>
    </span>
  );
  const group = (title: string, list: Item[]) => list.length > 0 && (
    <section>
      <SectionTitle right={<span className="tnum text-xs text-muted">{list.length}</span>}>{title}</SectionTitle>
      <RowList>{list.map((i) => <ItemRow key={`${i.kind}-${i.id}`} item={i} action={action(i)} />)}</RowList>
    </section>
  );
  const cards = items.filter((i) => i.kind === "card");
  const late = cards.filter((i) => i.overdue), open = cards.filter((i) => !i.done && !i.overdue), finished = cards.filter((i) => i.done);

  return (
    <div className="space-y-4">
      {node}
      <Link to="/projects" className="inline-flex min-h-11 md:min-h-8 items-center gap-1 text-sm text-ink2 hover:text-ink"><ArrowLeft className="h-4 w-4" />All projects</Link>
      <PageHeader title={p.title} subtitle={`${p.client_name} · ${range(p)} · ${p.owner_name ?? "No person in charge"}`}
        actions={<>{user?.staff_role === "owner" && <Btn tone="ghost" onClick={() => setSheet("template")}>Save as template</Btn>}<Btn onClick={() => setSheet("edit")}>Edit</Btn><Btn onClick={() => setSheet("link")}>Attach existing</Btn><Btn tone="primary" icon="plus" onClick={() => setSheet("add")}>Add item</Btn></>} />

      <Nested>
        <div className="flex flex-wrap items-center gap-3">
          <span className="tnum text-3xl font-semibold text-ink">{v.percent}%</span>
          <HealthPill health={v.health} />
          <span className="text-sm text-ink2">{v.reason}</span>
          <span className="ml-auto text-xs text-muted">{v.done} of {v.total} done</span>
        </div>
        <div className="mt-2"><ProgressBar percent={v.percent} health={v.health} label="Project progress" /></div>
        {v.next && <p className="mt-2 text-sm text-ink">Do next: <b>{v.next.title}</b>{v.next.date ? ` (${shortDay(v.next.date)})` : ""}</p>}
      </Nested>

      <ProjectResults project={p} />

      {outside > 0 && <Callout tone="warn" compact>{outside} {outside === 1 ? "item is" : "items are"} dated outside this project. Change the item's date or the project's dates.</Callout>}
      <ProjectDocument projectId={p.id} />

      <TaskDatabase project={p} options={options.data} onChange={data.reload} />

      {cards.length === 0 ? (
        <Empty compact icon="plus" title="No content yet" hint="Add a content card or attach ones you already have." action={<Btn tone="primary" onClick={() => setSheet("add")}>Add item</Btn>} />
      ) : (
        <>
          {group("Late", late)}
          {group("Open", open)}
          {finished.length > 0 && <Btn tone="ghost" size="sm" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>{showDone ? "Hide done" : `Show ${finished.length} done`}</Btn>}
          {showDone && group("Done", finished)}
        </>
      )}

      {sheet === "add" && <AddItem project={p} onClose={() => setSheet(null)} onDone={done} />}
      {sheet === "template" && <SaveTemplate project={p} onClose={() => setSheet(null)} />}
      {sheet === "link" && <LinkExisting project={p} onClose={() => setSheet(null)} onDone={done} />}
      {sheet === "edit" && <ProjectSheet project={p} onClose={() => setSheet(null)} onDeleted={() => navigate("/projects")} onSaved={(_, out) => { done(); if (out > 0) notify(`${out} item(s) are now outside the project dates.`); }} />}
    </div>
  );
}
