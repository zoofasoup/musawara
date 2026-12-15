// One header for every team page: title, one line of context, and the page's main actions on the right.
import type { ReactNode } from "react";
import { useT } from "../context/LangContext";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  const t = useT();
  return (
    <div className="mb-4 flex flex-col gap-3 md:flex-row md:flex-wrap md:items-start md:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-ink">{t(title)}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink2">{typeof subtitle === "string" ? t(subtitle) : subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 max-md:[&>*:only-child]:w-full">{actions}</div>}
    </div>
  );
}
