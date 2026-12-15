// The site's route tabs (where you are): text with an underline. Choices you hold in state use Segmented, a recessed pill, so they differ.
// Used for the client menu, My tasks and the CRM sections.
import type { ReactNode } from "react";

/** Class for one tab: plain text with a line under the open one. Route tabs are underlined, choices (Segmented) are a recessed pill,
 *  so the two never look alike. */
export const pillTabCls = (on: boolean) =>
  `press relative inline-flex min-h-11 items-center gap-1 whitespace-nowrap border-b-2 px-3 text-sm font-medium md:min-h-9 ${on ? "border-[var(--accent)] text-ink" : "border-transparent text-ink2 hover:text-ink"}`;

/** Scrolls sideways when the tabs are wider than the screen; sticks under the phone top bar while the page scrolls.
 *  pinned={false}: the page already freezes the row it sits in, so the row is plain. */
export function PillNav({ label, children, className = "", pinned = true }: { label: string; children: ReactNode; className?: string; pinned?: boolean }) {
  const nav = pinned ? "sticky top-[4.25rem] z-10 -mx-3 px-3 md:static md:top-auto md:bg-transparent md:backdrop-blur-none" : "";
  return (
    <nav aria-label={label} className={`${nav} overflow-x-auto border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${pinned ? "bg-bg/80 backdrop-blur-xl" : ""} ${className}`}>
      <div className="-mb-px inline-flex min-w-max gap-1">{children}</div>
    </nav>
  );
}
