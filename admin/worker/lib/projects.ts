// How a project is doing, worked out from its children (content cards and tasks). Pure functions, no I/O: the numbers are computed
// on every read so they can never drift from the cards and tasks themselves.

import { addDaysYmd } from "./planning";

export type Child = {
  kind: "card" | "task";
  id: number;
  title: string;
  date: string | null;               // planned_date of a card, due_date of a task
  progress?: string | null;          // cards: the Kanban column people drag
  stage?: string | null;             // cards: moves with the Publish post
  status?: string | null;            // tasks
};
export type ProjectDates = { start_date: string; end_date: string; status_override: "paused" | "done" | "cancelled" | null };
export type Health = "cancelled" | "paused" | "done" | "late" | "at_risk" | "on_track";
export type Verdict = { health: Health; reason: string; done: number; total: number; percent: number; overdue: number; next: { kind: "card" | "task"; id: number; title: string; date: string | null } | null };

export const childDone = (c: Child) =>
  c.kind === "task" ? c.status === "done" : c.progress === "Scheduled" || c.progress === "Posted" || c.stage === "scheduled" || c.stage === "published";

export const childOverdue = (c: Child, today: string) => !childDone(c) && ((c.date !== null && c.date < today) || (c.kind === "card" && c.progress === "Failed"));

export const outsideRange = (children: Child[], start: string, end: string) => children.filter((c) => c.date !== null && (c.date < start || c.date > end));

const days = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Open children, the overdue ones first, then by date (undated last). */
export function openFirst(children: Child[], today: string): Child[] {
  return children.filter((c) => !childDone(c)).sort((a, b) => Number(childOverdue(b, today)) - Number(childOverdue(a, today)) || (a.date ?? "9999").localeCompare(b.date ?? "9999") || a.id - b.id);
}

export function projectVerdict(p: ProjectDates, children: Child[], today: string): Verdict {
  const total = children.length;
  const done = children.filter(childDone).length;
  const percent = total ? Math.round((done / total) * 100) : 0;
  const overdue = children.filter((c) => childOverdue(c, today)).length;
  const first = openFirst(children, today)[0];
  const next = first ? { kind: first.kind, id: first.id, title: first.title, date: first.date } : null;
  const of = (health: Health, reason: string): Verdict => ({ health, reason, done, total, percent, overdue, next });

  if (p.status_override === "cancelled") return of("cancelled", "Cancelled");
  if (p.status_override === "paused") return of("paused", "Paused");
  if (p.status_override === "done") return of("done", "Marked as done");
  if (total > 0 && done === total) return of("done", `All ${plural(total, "item")} done`);
  if (today > p.end_date) return of("late", total ? `Ended ${plural(days(p.end_date, today), "day")} ago, ${total - done} open` : `Ended ${plural(days(p.end_date, today), "day")} ago, no items`);
  if (overdue > 0) return of("at_risk", `${plural(overdue, "item")} overdue`);
  const outside = outsideRange(children, p.start_date, p.end_date).length;
  if (outside > 0) return of("at_risk", `${plural(outside, "item")} dated outside the project`);
  const span = days(p.start_date, addDaysYmd(p.end_date, 1));
  const elapsed = Math.min(100, Math.max(0, Math.round((days(p.start_date, today) / span) * 100)));
  if (total > 0 && elapsed >= 30 && elapsed - percent > 25) return of("at_risk", `${elapsed}% of the time used, ${percent}% done`);
  if (total === 0 && days(today, p.end_date) <= 7) return of("at_risk", "Ends within a week and has no items");
  if (total === 0) return of("on_track", "No items yet");
  return of("on_track", next ? `Next: ${next.title}` : "Nothing open");
}
