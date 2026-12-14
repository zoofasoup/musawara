// Cmd+K (Ctrl+K): jump to a client, project, task or content card by typing part of its title (audit roadmap PR 9).
// Results come from /api/admin/search, already limited to the person's brands and role. Open it from anywhere in the team app.
import { useEffect, useState } from "react";
import { Command } from "cmdk";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useT } from "../context/LangContext";

type Hit = { id: number; title?: string; name?: string; client_name?: string; project_id?: number | null };
type Found = { clients: Hit[]; projects: Hit[]; tasks: Hit[]; cards: Hit[] };
const EMPTY: Found = { clients: [], projects: [], tasks: [], cards: [] };

export function CommandMenu() {
  const t = useT();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found>(EMPTY);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
    };
    const external = () => setOpen(true);
    window.addEventListener("keydown", key);
    window.addEventListener("open-search", external);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("open-search", external); };
  }, []);

  useEffect(() => {
    if (!open) { setQ(""); setFound(EMPTY); return; }
    if (q.trim().length < 2) { setFound(EMPTY); return; }
    let live = true;
    const timer = window.setTimeout(() => {
      api<Found>(`/admin/search?q=${encodeURIComponent(q.trim())}`).then((r) => live && setFound(r)).catch(() => live && setFound(EMPTY));
    }, 150);
    return () => { live = false; window.clearTimeout(timer); };
  }, [q, open]);

  if (!open) return null;
  const go = (path: string) => { setOpen(false); navigate(path); };
  const none = Object.values(found).every((l) => l.length === 0);
  const group = (heading: string, list: Hit[], path: (h: Hit) => string) => list.length > 0 && (
    <Command.Group heading={t(heading)} className="px-1 py-1 text-xs text-muted [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5">
      {list.map((h) => (
        <Command.Item key={`${heading}-${h.id}`} value={`${heading}-${h.id}`} onSelect={() => go(path(h))}
          className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm text-ink data-[selected=true]:bg-surface2">
          <span className="min-w-0 truncate">{h.title ?? h.name}</span>
          {h.client_name && <span className="shrink-0 text-xs text-muted">{h.client_name}</span>}
        </Command.Item>
      ))}
    </Command.Group>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 px-3 pt-[12vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <Command shouldFilter={false} label={t("Search")} className="pop-in w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--shadow-soft)]"
        onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
        <Command.Input autoFocus value={q} onValueChange={setQ} placeholder={t("Search clients, projects, tasks, content…")}
          className="h-12 w-full border-b border-border/70 bg-transparent px-4 text-sm text-ink outline-none placeholder:text-muted" />
        <Command.List className="max-h-80 overflow-y-auto p-1">
          {q.trim().length >= 2 && none && <p className="px-3 py-6 text-center text-sm text-muted">{t("Nothing found")}</p>}
          {q.trim().length < 2 && <p className="px-3 py-6 text-center text-sm text-muted">{t("Type at least two letters.")}</p>}
          {group("Clients", found.clients, (h) => `/c/${h.id}`)}
          {group("Projects", found.projects, (h) => `/projects/${h.id}`)}
          {group("Tasks", found.tasks, (h) => (h.project_id ? `/projects/${h.project_id}` : "/board"))}
          {group("Content", found.cards, (h) => `/planning?card=${h.id}`)}
        </Command.List>
      </Command>
    </div>
  );
}
