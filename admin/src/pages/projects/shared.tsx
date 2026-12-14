// Types and small pieces shared by the Projects timeline, the project page and Today.
import { Link } from "react-router-dom";
import { Pill, type Tone } from "../../components/kit";

export type Health = "cancelled" | "paused" | "done" | "late" | "at_risk" | "on_track";
export type Item = {
  kind: "card" | "task"; id: number; title: string; date: string | null; progress?: string | null; stage?: string | null; status?: string | null;
  content_kind?: string | null; project_id: number | null; client_id: number; owner_user_id: number | null; owner_name: string | null; done: boolean; overdue: boolean; match?: boolean; inside?: boolean;
};
export type Verdict = { health: Health; reason: string; done: number; total: number; percent: number; overdue: number; next: { kind: "card" | "task"; id: number; title: string; date: string | null } | null };
export type Project = { id: number; client_id: number; client_name: string; title: string; start_date: string; end_date: string; owner_user_id: number | null; owner_name: string | null; status_override: "paused" | "done" | "cancelled" | null; notes: string };
export type ProjectRow = Project & { verdict: Verdict; items: Item[] };
export type Options = { projects: Array<{ id: number; client_id: number; title: string; start_date: string; end_date: string }>; owners: Array<{ id: number; name: string }> };

export const HEALTH: Record<Health, { label: string; tone: Tone; bar: string }> = {
  late: { label: "Late", tone: "crit", bar: "bg-crit" },
  at_risk: { label: "At risk", tone: "warn", bar: "bg-warn" },
  on_track: { label: "On track", tone: "accent", bar: "bg-[var(--accent)]" },
  done: { label: "Done", tone: "good", bar: "bg-good" },
  paused: { label: "Paused", tone: "neutral", bar: "bg-muted" },
  cancelled: { label: "Cancelled", tone: "neutral", bar: "bg-muted" },
};

export const HealthPill = ({ health }: { health: Health }) => <Pill tone={HEALTH[health].tone} dot>{HEALTH[health].label}</Pill>;

export const shortDay = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const range = (p: { start_date: string; end_date: string }) => `${shortDay(p.start_date)} to ${shortDay(p.end_date)}`;

export function ProgressBar({ percent, health, label }: { percent: number; health: Health; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-surface3">
      <span className={`block h-full rounded-full ${HEALTH[health].bar}`} style={{ width: `${percent}%` }} />
    </div>
  );
}

export function ProjectChip({ id, title }: { id: number | null | undefined; title: string | null | undefined }) {
  if (!id || !title) return null;
  return <Link to={`/projects/${id}`} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} className="inline-flex max-w-full items-center truncate rounded-lg bg-surface3 px-2 py-0.5 text-[11px] font-medium text-ink2 hover:text-ink">{title}</Link>;
}
