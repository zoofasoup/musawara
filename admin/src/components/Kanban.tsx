// The shared kanban board: columns of cards you can drag between columns (mouse, touch, or keyboard).
// It owns only dragging, the optimistic move and the column layout; what a card looks like and what a move
// does come from the screen. Build every board from this, never with raw HTML5 drag events.
import { useState, type ReactNode, useEffect } from "react";
import { Icon } from "./icons";
import { cn } from "@/lib/utils";
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";

export type KanbanColumn = {
  id: string;
  label: string;
  /** Cards can be dropped here. Default true. A column that only fills in by itself sets false. */
  droppable?: boolean;
  /** Shown when the column has no cards. */
  empty?: string;
  /** Tailwind background class for the little colour bar before the title, e.g. "bg-chart-3". */
  color?: string;
  /** The real number of cards in the column when `items` holds only part of them. Default: the cards shown. */
  total?: number;
  /** When the column shows only part of its cards: loads more of them. Shows a "Show more" button under the cards. */
  onMore?: () => void;
  /** Adds a "+" in the header and an "Add new" row at the bottom of the column. */
  onAdd?: () => void;
};

type Props<T> = {
  columns: KanbanColumn[];
  items: T[];
  getId: (item: T) => number | string;
  getColumn: (item: T) => string;
  /** Whether this card may be dragged at all (a locked card stays put). Default true. */
  canDrag?: (item: T) => boolean;
  renderCard: (item: T) => ReactNode;
  /** Called after a drop on another column. Throw to refuse: the card returns to where it was. */
  onMove: (item: T, toColumn: string) => Promise<void>;
  className?: string;
};

function Card<T>({ id, draggable, children }: { id: string; draggable: boolean; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, disabled: !draggable });
  return (
    <div
      ref={setNodeRef}
      {...(draggable ? { ...attributes, ...listeners } : {})}
      className={`touch-manipulation select-none ${isDragging ? "opacity-40" : ""} ${draggable ? "cursor-grab active:cursor-grabbing" : "cursor-default"}`}
    >
      {children}
    </div>
  );
}

function Column({ col, count, children }: { col: KanbanColumn; count: number; children: ReactNode }) {
  const droppable = col.droppable !== false;
  const { setNodeRef, isOver } = useDroppable({ id: col.id, disabled: !droppable });
  return (
    <section
      ref={setNodeRef}
      aria-label={col.label}
      className={`min-h-48 min-w-0 rounded-2xl border p-2 transition-colors ${isOver ? "border-transparent bg-[var(--accent)]/10 ring-2 ring-[var(--accent)]/30" : "border-ink/[0.06] bg-ink/[0.04]"}`}
    >
      <h3 className="flex items-center gap-2 px-1 py-1 text-sm font-medium text-ink">
        <span aria-hidden="true" className={`h-4 w-1 rounded-full ${col.color ?? "bg-muted"}`} />
        <span className="min-w-0 truncate">{col.label}</span>
        <span className="rounded-full bg-surface px-1 text-xs font-normal text-ink2">{count}</span>
        {col.onAdd && (
          <button type="button" onClick={col.onAdd} aria-label={`Add to ${col.label}`} className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-full text-ink2 hover:bg-surface hover:text-ink">
            <Icon name="plus" className="h-4 w-4" />
          </button>
        )}
      </h3>
      <div className="space-y-2">{children}</div>
      {col.onAdd && (
        <button type="button" onClick={col.onAdd} className="mt-2 flex min-h-9 w-full items-center gap-1 rounded-xl px-2 text-sm text-ink2 hover:bg-surface/70 hover:text-ink">
          <Icon name="plus" className="h-4 w-4" />Add new
        </button>
      )}
    </section>
  );
}

/** The column under the pointer wins; only when the pointer is over none (keyboard drags) the biggest overlap decides.
 *  The default (overlap only) let a tall neighbour beat a short, empty column the pointer was right over. */
const collision: CollisionDetection = (args) => {
  const hit = pointerWithin(args);
  return hit.length ? hit : rectIntersection(args);
};

export function Kanban<T>({ columns, items, getId, getColumn, canDrag = () => true, renderCard, onMove, className = "" }: Props<T>) {
  // Where a card sits while its move is being saved, so a drop shows at once and is undone if refused.
  const [pending, setPending] = useState<Record<string, string>>({});
  const [active, setActive] = useState<T | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor)
  );
  const key = (i: T) => String(getId(i));
  const colOf = (i: T) => pending[key(i)] ?? getColumn(i);

  // While a card is held the cursor is the closed hand over the whole page, not only over the card.
  useEffect(() => {
    document.documentElement.classList.toggle("is-dragging", !!active);
    return () => document.documentElement.classList.remove("is-dragging");
  }, [active]);
  const onDragStart = (e: DragStartEvent) => setActive(items.find((i) => key(i) === e.active.id) ?? null);
  const onDragEnd = async (e: DragEndEvent) => {
    setActive(null);
    const item = items.find((i) => key(i) === e.active.id);
    const to = e.over?.id == null ? null : String(e.over.id);
    if (!item || !to || to === colOf(item)) return;
    const k = key(item);
    setPending((p) => ({ ...p, [k]: to }));
    try {
      await onMove(item, to);
    } catch {
      /* the screen's onMove reports why; the card just goes back */
    } finally {
      setPending((p) => {
        const { [k]: _gone, ...rest } = p;
        return rest;
      });
    }
  };

  return (
    <DndContext sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}>
      <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5", className)}>
        {columns.map((col) => {
          const here = items.filter((i) => colOf(i) === col.id);
          return (
            <Column key={col.id} col={col} count={col.total ?? here.length}>
              {here.map((i) => (
                <Card key={key(i)} id={key(i)} draggable={canDrag(i) && !(key(i) in pending)}>
                  {renderCard(i)}
                </Card>
              ))}
              {!here.length && !col.total && <p className="rounded-xl border border-dashed border-ink/15 px-1 py-6 text-center text-xs text-muted">{col.empty ?? "Empty"}</p>}
              {col.total !== undefined && col.total > here.length && here.length > 0 && (
                <div className="flex flex-col items-center gap-1 px-1 py-2 text-center text-xs text-muted">
                  <p>Showing {here.length} of {col.total}</p>
                  {col.onMore && <button type="button" onClick={col.onMore} className="min-h-9 rounded-xl px-3 text-ink2 hover:bg-surface/70 hover:text-ink">Show more</button>}
                </div>
              )}
            </Column>
          );
        })}
      </div>
      <DragOverlay dropAnimation={{ duration: 200, easing: "cubic-bezier(0.22,1,0.36,1)" }}>
        {active ? <div className="rotate-1 cursor-grabbing shadow-lg">{renderCard(active)}</div> : null}
      </DragOverlay>
    </DndContext>
  );
}
