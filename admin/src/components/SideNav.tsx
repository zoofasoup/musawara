import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { Icon, type IconName } from "./icons";
import { useT } from "../context/LangContext";
import { TONE } from "../lib/tone";
import type { Tone } from "./kit";

export type SideItem = { to: string; label: string; icon: IconName; /** small status on the right */ note?: string; tone?: Tone };

/**
 * A page made of several parts (Settings): on a desktop screen the parts are listed in the main sidebar, under the area's own item (no second column
 * beside the page, so the part you picked gets the full width); on a phone they are a row you scroll sideways above the part.
 */
export function SideNav({ label, items, children }: { label: string; items: SideItem[]; children: ReactNode }) {
  const t = useT();
  return (
    <div className="grid grid-cols-1 gap-4">
      <nav aria-label={t(label)} className="-mx-4 flex gap-1 overflow-x-auto px-4 md:hidden">
        {items.map((i) => (
          <NavLink
            key={i.to}
            to={i.to}
            className={({ isActive }) =>
              `flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm transition-colors md:min-h-8 ${
                isActive ? "bg-surface font-medium text-ink shadow-[var(--shadow-soft)]" : "text-ink2 hover:bg-surface3 hover:text-ink"
              }`
            }
          >
            <Icon name={i.icon} className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{t(i.label)}</span>
            {i.note && (
              <span className="inline-flex items-center gap-1 text-xs text-muted">
                {i.tone && <i className={`h-1.5 w-1.5 rounded-full ${TONE[i.tone === "accent" ? "neutral" : i.tone].dot}`} aria-hidden />}
                {i.note}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
