// One small item (a content card or a task) in a list: what it is, when, who, and the one thing you can do with it.
import type { ReactNode } from "react";
import { Icon } from "../../components/icons";
import { shortDay, type Item } from "./shared";

export function ItemRow({ item, action, extra, footer }: { item: Item; action?: ReactNode; extra?: ReactNode; footer?: ReactNode }) {
  const state = item.kind === "task" ? ({ todo: "To do", doing: "In progress", review: "In review", done: "Done" } as Record<string, string>)[item.status ?? "todo"] : item.progress;
  return (
    <li className="flex items-center gap-3 p-3">
      <Icon name={item.kind === "card" ? "camera" : "check"} className="h-4 w-4 shrink-0 self-start text-muted" aria-label={item.kind === "card" ? "Content" : "Task"} />
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-medium ${item.done ? "text-muted line-through" : "text-ink"}`}>{item.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-muted [&>*+*]:before:mr-1 [&>*+*]:before:content-['·']">
          <span>{state}</span>
          {item.date && <span className={item.overdue ? "font-semibold text-crit" : ""}>{item.overdue ? "Late, " : ""}{shortDay(item.date)}</span>}
          <span>{item.owner_name ?? "No owner"}</span>
          {extra}
        </p>
        {footer && <div className="mt-1 flex">{footer}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </li>
  );
}
