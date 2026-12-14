// A timeline of items as bars from a start day to an end day (audit roadmap PR 18). Drag a bar sideways to move both dates by the same
// number of days. Days are YYYY-MM-DD strings (Asia/Jakarta calendar days). It owns the grid and the dragging; the screen owns what a bar says.
import { useRef, useState, type ReactNode } from "react";
import { useT } from "../context/LangContext";

type Props<T> = {
  items: T[];
  getId: (x: T) => number | string;
  getLabel: (x: T) => ReactNode;
  /** A bar needs at least one of the two; one date alone draws a one-day marker. */
  getStart: (x: T) => string | null;
  getEnd: (x: T) => string | null;
  barClass: (x: T) => string;
  onOpen: (x: T) => void;
  /** Called after a drag with the new dates. Throw to refuse: the bar goes back. */
  onMove: (x: T, start: string, end: string) => Promise<void>;
  /** The range to show at least (the project's dates). */
  from: string;
  to: string;
  today: string;
};

const DAY = 86_400_000;
const WIDTH = 28;
const dayNo = (ymd: string) => Math.round(Date.parse(`${ymd}T00:00:00Z`) / DAY);
const ymdOf = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);

export function Timeline<T>({ items, getId, getLabel, getStart, getEnd, barClass, onOpen, onMove, from, to, today }: Props<T>) {
  const t = useT();
  const [drag, setDrag] = useState<{ id: string; days: number } | null>(null);
  const [pending, setPending] = useState<Record<string, number>>({});
  const moved = useRef(false);
  const dated = items.filter((x) => getStart(x) || getEnd(x));
  const undated = items.length - dated.length;
  const span = (x: T): [number, number] => {
    const a = getStart(x) ?? getEnd(x)!, b = getEnd(x) ?? getStart(x)!;
    return [dayNo(a), dayNo(b)];
  };
  const all = dated.flatMap(span);
  const first = Math.min(dayNo(from), ...all), last = Math.max(dayNo(to), ...all);
  const days = last - first + 1;
  const weeks: Array<{ at: number; label: string }> = [];
  for (let d = first; d <= last; d++) if (new Date(d * DAY).getUTCDay() === 1 || d === first) weeks.push({ at: d - first, label: new Date(d * DAY).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" }) });

  function down(e: React.PointerEvent, x: T) {
    const id = String(getId(x));
    const startX = e.clientX;
    moved.current = false;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const days = Math.round((ev.clientX - startX) / WIDTH);
      if (Math.abs(ev.clientX - startX) > 4) moved.current = true;
      setDrag({ id, days });
    };
    const up = async (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const shiftBy = Math.round((ev.clientX - startX) / WIDTH);
      setDrag(null);
      if (!moved.current || shiftBy === 0) return;
      const [a, b] = span(x);
      setPending((p) => ({ ...p, [id]: shiftBy }));
      try { await onMove(x, ymdOf(a + shiftBy), ymdOf(b + shiftBy)); } catch { /* the screen reports why */ } finally { setPending((p) => { const { [id]: _g, ...rest } = p; return rest; }); }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-2xl border border-border/70 bg-surface shadow-[var(--shadow-soft)]">
        <div className="relative" style={{ width: `${days * WIDTH + 160}px` }}>
          <div className="sticky top-0 flex h-7 border-b border-border/70 bg-surface2 text-[11px] text-muted" aria-hidden="true">
            <div className="w-40 shrink-0 px-3 leading-7">{t("Task")}</div>
            <div className="relative flex-1">{weeks.map((w) => <span key={w.at} className="absolute top-0 leading-7" style={{ left: w.at * WIDTH + 4 }}>{w.label}</span>)}</div>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute bottom-0 top-7 w-px bg-crit/60" style={{ left: 160 + (dayNo(today) - first) * WIDTH + WIDTH / 2 }} />
          {dated.map((x) => {
            const id = String(getId(x));
            const shiftBy = drag?.id === id ? drag.days : pending[id] ?? 0;
            const [a, b] = span(x);
            return (
              <div key={id} className="flex h-9 items-center border-b border-border/50 last:border-0">
                <div className="w-40 shrink-0 truncate px-3 text-xs text-ink">{getLabel(x)}</div>
                <div className="relative h-full flex-1">
                  <div role="button" tabIndex={0} aria-label={`${t("Open task")}`} title={`${ymdOf(a + shiftBy)} → ${ymdOf(b + shiftBy)}`}
                    onPointerDown={(e) => down(e, x)} onClick={() => { if (!moved.current) onOpen(x); }}
                    onKeyDown={(e) => { if (e.key === "Enter") onOpen(x); }}
                    className={`absolute top-1.5 h-6 cursor-grab touch-none select-none rounded-lg active:cursor-grabbing ${barClass(x)}`}
                    style={{ left: (a - first + shiftBy) * WIDTH + 2, width: (b - a + 1) * WIDTH - 4 }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {undated > 0 && <p className="text-xs text-muted">{undated} {t(undated === 1 ? "task has no dates" : "tasks have no dates")}</p>}
    </div>
  );
}
