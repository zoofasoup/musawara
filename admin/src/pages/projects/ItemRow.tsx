// One small item (a content card or a task) in a list: what it is, when, who, and the one thing you can do with it.
import type { ReactNode } from "react";
import { Pill } from "../../components/kit";
import { shortDay, type Item } from "./shared";

export function ItemRow({ item, action, extra }: { item: Item; action?: ReactNode; extra?: ReactNode }) {
  const state = item.kind === "task" ? ({ todo: "To do", doing: "In progress", review: "In review", done: "Done" } as Record<string, string>)[item.status ?? "todo"] : item.progress;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
      <div className="min-w-0 flex-1 basis-48">
        <p className={`truncate text-sm font-medium ${item.done ? "text-muted line-through" : "text-ink"}`}>{item.title}</p>
        <p className="flex flex-wrap items-center gap-1 text-xs text-muted">
          <Pill tone="neutral" icon={item.kind === "card" ? "camera" : "check"}>{item.kind === "card" ? "Content" : "Task"}</Pill>
          <span>{state}</span>
          {item.date && <span className={item.overdue ? "font-semibold text-crit" : ""}>{item.overdue ? "Late, " : ""}{shortDay(item.date)}</span>}
          <span>{item.owner_name ?? "No owner"}</span>
          {extra}
        </p>
      </div>
      {action}
    </li>
  );
}
