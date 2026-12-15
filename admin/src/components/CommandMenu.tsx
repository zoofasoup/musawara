// Cmd+K (Ctrl+K): jump to a client, project, task or content card by typing part of its title (audit roadmap PR 9).
// Results come from /api/admin/search, already limited to the person's brands and role. Open it from anywhere in the team app.
import { useEffect, useState } from "react";
import { Command } from "cmdk";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useT } from "../context/LangContext";
import { Icon, type IconName } from "./icons";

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
  const group = (heading: string, icon: IconName, list: Hit[], path: (h: Hit) => string) => list.length > 0 && (
    <Command.Group heading={t(heading)} className="px-1 pb-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted">
      {list.map((h) => (
        <Command.Item key={`${heading}-${h.id}`} value={`${heading}-${h.id}`} onSelect={() => go(path(h))}
          className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink data-[selected=true]:bg-ink/[0.06]">
          <Icon name={icon} className="h-4 w-4 shrink-0 text-muted" />
          <span className="min-w-0 flex-1 truncate">{h.title ?? h.name}</span>
          {h.client_name && <span className="shrink-0 text-xs text-muted">{h.client_name}</span>}
        </Command.Item>
      ))}
    </Command.Group>
  );
  const kbd = "rounded-md bg-ink/[0.06] px-1 py-0.5 text-xs text-muted";

  // The box sits where it would be if it were centred at its tallest, and grows downward, so it never jumps while you type.
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-scrim/25 dark:bg-scrim/50 px-4 pt-[max(4rem,calc(50dvh-16rem))]" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <Command shouldFilter={false} label={t("Search")} className="pop-in w-full max-w-xl overflow-hidden rounded-3xl bg-popover shadow-[0_24px_60px_-20px_rgba(24,24,24,0.4)]"
        onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
        <div className="flex items-center gap-3 border-b border-border/70 px-4">
          <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden><circle cx="7" cy="7" r="4.75" /><path d="m10.5 10.5 3 3" /></svg>
          <Command.Input autoFocus value={q} onValueChange={setQ} placeholder={t("Search clients, projects, tasks, content…")}
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted" />
          <kbd className={kbd}>esc</kbd>
        </div>
        <Command.List className="max-h-80 overflow-y-auto p-1">
          {q.trim().length >= 2 && none && <p className="px-3 py-8 text-center text-sm text-muted">{t("Nothing found")}</p>}
          {q.trim().length < 2 && <p className="px-3 py-8 text-center text-sm text-muted">{t("Type at least two letters.")}</p>}
          {group("Clients", "building", found.clients, (h) => `/c/${h.id}`)}
          {group("Projects", "chart", found.projects, (h) => `/projects/${h.id}`)}
          {group("Tasks", "check", found.tasks, (h) => (h.project_id ? `/projects/${h.project_id}` : "/board"))}
          {group("Content", "clock", found.cards, (h) => `/planning?card=${h.id}`)}
        </Command.List>
        <div className="flex items-center gap-3 border-t border-border/70 px-4 py-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1"><kbd className={kbd}>↑↓</kbd>{t("to move")}</span>
          <span className="inline-flex items-center gap-1"><kbd className={kbd}>↵</kbd>{t("to open")}</span>
        </div>
      </Command>
    </div>
  );
}
