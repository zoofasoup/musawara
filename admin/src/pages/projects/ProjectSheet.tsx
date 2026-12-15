// Create or edit a big project: brand, name, dates, person in charge, and (when editing) pause / done / cancelled.
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Callout } from "../../components/Callout";
import { FormField, FormGrid } from "../../components/FormField";
import { Btn, ConfirmBtn, Sheet } from "../../components/kit";
import { useClientScope } from "../../context/ClientScope";
import { api, useApi } from "../../lib/api";
import type { Options, Project } from "./shared";

export function ProjectSheet({ project, onClose, onSaved, onDeleted }: { project?: Project; onClose: () => void; onSaved: (id: number, outside: number) => void; onDeleted?: () => void }) {
  const { clients, clientId } = useClientScope();
  const options = useApi<Options>("/admin/plan/projects/options");
  const [f, setF] = useState({
    client_id: String(project?.client_id ?? clientId ?? ""), title: project?.title ?? "", start_date: project?.start_date ?? "", end_date: project?.end_date ?? "",
    owner: String(project?.owner_user_id ?? ""), status: project?.status_override ?? "",
  });
  const templates = useApi<{ templates: Array<{ id: number; title: string; template_kind: string | null; task_count: number }> }>(project ? null : "/admin/templates");
  const [template, setTemplate] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    const body = { title: f.title, start_date: f.start_date, end_date: f.end_date, owner_user_id: f.owner ? Number(f.owner) : null };
    try {
      if (project) {
        const r = await api<{ outside: number }>(`/admin/plan/projects/${project.id}`, { method: "PATCH", body: { ...body, status_override: f.status || null } });
        onSaved(project.id, r.outside);
      } else if (template) {
        const r = await api<{ id: number }>(`/admin/templates/${template}/use`, { body: { client_id: Number(f.client_id), title: f.title, start_date: f.start_date, end_date: f.end_date || undefined } });
        onSaved(r.id, 0);
      } else {
        const r = await api<{ id: number }>("/admin/plan/projects", { body: { ...body, client_id: Number(f.client_id) } });
        onSaved(r.id, 0);
      }
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Sheet title={project ? "Edit project" : "New project"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <h2 className="text-base font-semibold text-ink">{project ? "Edit project" : "New project"}</h2>
        {!project && (
          <FormField label="Brand">
            <NativeSelect required aria-label="Brand" className="w-full" value={f.client_id} onChange={(e) => setF({ ...f, client_id: e.target.value })}>
              <option value="">Pick a brand</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </FormField>
        )}
        {!project && (templates.data?.templates.length ?? 0) > 0 && (
          <FormField label="Start from">
            <NativeSelect aria-label="Start from" className="w-full" value={template} onChange={(e) => setTemplate(e.target.value)}>
              <option value="">Empty project</option>
              {templates.data!.templates.map((x) => <option key={x.id} value={x.id}>{x.title} ({x.task_count} tasks)</option>)}
            </NativeSelect>
          </FormField>
        )}
        <FormField label="Project name">
          <Input required aria-label="Project name" maxLength={120} placeholder="Musafar Overseas" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        </FormField>
        <FormGrid>
          <FormField label="Starts">
            <Input required type="date" className="w-full" aria-label="Start date" value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value })} />
          </FormField>
          <FormField label="Ends">
            <Input required={!template} type="date" className="w-full" aria-label="End date" min={f.start_date || undefined} value={f.end_date} onChange={(e) => setF({ ...f, end_date: e.target.value })} />
          </FormField>
        </FormGrid>
        <FormField label="Person in charge">
          <NativeSelect aria-label="Person in charge" className="w-full" value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })}>
            <option value="">Nobody yet</option>
            {options.data?.owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </NativeSelect>
        </FormField>
        {project && (
          <FormField label="Status">
            <NativeSelect aria-label="Status" className="w-full" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as typeof f.status })}>
              <option value="">Worked out from the items</option>
              <option value="paused">Paused</option>
              <option value="done">Done</option>
              <option value="cancelled">Cancelled</option>
            </NativeSelect>
          </FormField>
        )}
        {error && <Callout tone="crit" compact>{error}</Callout>}
        <div className="flex flex-wrap items-center gap-2">
          <Btn type="submit" tone="primary" loading={busy}>{project ? "Save" : "Create project"}</Btn>
          {project && onDeleted && <ConfirmBtn label="Delete" confirmLabel="Delete project, keep its items" onConfirm={async () => { try { await api(`/admin/plan/projects/${project.id}`, { method: "DELETE" }); onDeleted(); } catch (err: any) { setError(err.message); } }} />}
        </div>
      </form>
    </Sheet>
  );
}
