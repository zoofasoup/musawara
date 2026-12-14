// A month grid of dated items you can drag to another day (audit roadmap PR 10). Shared shape with Kanban: it owns the grid and the
// dragging; what a chip looks like and what a move does come from the screen. Weeks start on Monday; days are YYYY-MM-DD strings.
import { useState, type ReactNode } from "react";
import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { Btn } from "./kit";
import { useT } from "../context/LangContext";

type Props<T> = {
  items: T[];
  getId: (x: T) => number | string;
  getDate: (x: T) => string | null;
  renderChip: (x: T) => ReactNode;
  /** Called after a drop on another day. Throw to refuse: the chip returns. */
  onMove: (x: T, ymd: string) => Promise<void>;
  /** First month shown, YYYY-MM. Default: the current month. */
  start?: string;
  today: string;
};

const pad = (n: number) => String(n).padStart(2, "0");
/** The 6 weeks (Monday first) that cover a month, as YYYY-MM-DD. */
export function monthDays(ym: string): string[] {
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => new Date(Date.UTC(y, m - 1, 1 - lead + i)).toISOString().slice(0, 10));
}
const shift = (ym: string, by: number) => { const [y, m] = ym.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + by, 1)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`; };

function Chip({ id, children }: { id: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id });
  return <div ref={setNodeRef} {...attributes} {...listeners} className={`touch-manipulation select-none ${isDragging ? "opacity-40" : ""}`}>{children}</div>;
}
function Day({ ymd, inMonth, today, children }: { ymd: string; inMonth: boolean; today: boolean; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: ymd });
  return (
    <div ref={setNodeRef} className={`min-h-20 min-w-0 rounded-xl p-1 ${inMonth ? "bg-surface2/70" : "bg-surface2/30"} ${isOver ? "ring-2 ring-[var(--accent)]/40" : ""}`}>
      <span className={`tnum mb-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] ${today ? "bg-[var(--accent)] font-semibold text-white" : inMonth ? "text-ink2" : "text-muted"}`}>{Number(ymd.slice(8))}</span>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

export function MonthCalendar<T>({ items, getId, getDate, renderChip, onMove, start, today }: Props<T>) {
  const t = useT();
  const [ym, setYm] = useState(start ?? today.slice(0, 7));
  const [pending, setPending] = useState<Record<string, string>>({});
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }));
  const key = (x: T) => String(getId(x));
  const dateOf = (x: T) => pending[key(x)] ?? getDate(x);
  const days = monthDays(ym);
  const label = new Date(`${ym}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
  const undated = items.filter((x) => !dateOf(x));

  async function end(e: DragEndEvent) {
    const item = items.find((x) => key(x) === e.active.id);
    const to = e.over ? String(e.over.id) : null;
    if (!item || !to || to === dateOf(item)) return;
    const k = key(item);
    setPending((p) => ({ ...p, [k]: to }));
    try { await onMove(item, to); } catch { /* the screen reports why; the chip goes back */ } finally { setPending((p) => { const { [k]: _g, ...rest } = p; return rest; }); }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Btn size="sm" tone="ghost" aria-label={t("Previous month")} onClick={() => setYm(shift(ym, -1))}>‹</Btn>
        <span className="min-w-32 text-center text-sm font-medium text-ink">{label}</span>
        <Btn size="sm" tone="ghost" aria-label={t("Next month")} onClick={() => setYm(shift(ym, 1))}>›</Btn>
        <Btn size="sm" tone="ghost" onClick={() => setYm(today.slice(0, 7))}>{t("Today")}</Btn>
      </div>
      <DndContext sensors={sensors} onDragEnd={end}>
        <div className="grid grid-cols-7 gap-1 px-1 text-left text-[11px] text-muted" aria-hidden="true">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d}>{t(d)}</span>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((d) => (
            <Day key={d} ymd={d} inMonth={d.slice(0, 7) === ym} today={d === today}>
              {items.filter((x) => dateOf(x) === d).map((x) => <Chip key={key(x)} id={key(x)}>{renderChip(x)}</Chip>)}
            </Day>
          ))}
        </div>
        <DragOverlay />
      </DndContext>
      {undated.length > 0 && <p className="text-xs text-muted">{undated.length} {t(undated.length === 1 ? "task has no due date" : "tasks have no due date")}</p>}
    </div>
  );
}
