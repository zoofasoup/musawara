// Small shared primitives: skeletons, empty/error states, badges, deltas, sparkline.

import type { ReactNode } from "react";
import { useT } from "../context/LangContext";
import { fmtNum } from "../lib/format";
import { statusTone } from "../lib/tone";
import { Pill } from "./kit";
import { Icon, type IconName } from "./icons";

import { Skeleton } from "@/components/ui/skeleton";
export { Skeleton };

export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="rounded-2xl bg-surface p-5 shadow-[var(--shadow-soft)] space-y-3">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={`h-4 ${i === 0 ? "w-1/3" : "w-full"}`} />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useT();
  // A refused request is not a fault: say so, and do not offer a retry that cannot help.
  const denied = /forbidden|do not have access/i.test(message);
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl bg-surface px-6 py-8 text-center shadow-[var(--shadow-soft)]">
      <div className={`mb-2 inline-flex h-10 w-10 items-center justify-center rounded-xl ${denied ? "bg-surface2 text-muted" : "bg-crit/8 text-crit"}`}>
        <Icon name={denied ? "key" : "alert"} className="h-5 w-5" />
      </div>
      <p className={`text-sm font-semibold ${denied ? "text-ink" : "text-crit"}`}>{t(denied ? "No access" : "Something went wrong")}</p>
      <p className="mt-1 text-xs text-ink2">{denied ? t("You do not have access to this. Ask an Owner if you need it.") : message}</p>
      {onRetry && !denied && (
        <button
          onClick={onRetry}
          className="mt-4 inline-flex min-h-9 items-center gap-1 rounded-xl bg-surface3 px-4 text-xs font-medium text-ink transition-colors hover:bg-surface3/70"
        >
          {t("Try again")}
        </button>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: string | null }) {
  if (!status) return null;
  return (
    <Pill tone={statusTone(status)} size="sm" dot={false}>
      {status.replace(/_/g, " ").toLowerCase()}
    </Pill>
  );
}

export function SeverityDot({ severity }: { severity: string }) {
  return (
    <span
      className={`mt-1 inline-block h-2 w-2 shrink-0 rounded-full ${severity === "critical" ? "bg-crit" : "bg-warn"}`}
      title={severity}
    />
  );
}

/**
 * Delta vs previous period. `direction`:
 *  - "higher-better" (results, CTR, reach) — up is green
 *  - "lower-better"  (CPR, CPM) — down is green
 *  - "neutral"       (spend, frequency) — informational gray
 */
export function Delta({
  current,
  previous,
  direction = "higher-better",
  className = "",
}: {
  current: number | null | undefined;
  previous: number | null | undefined;
  direction?: "higher-better" | "lower-better" | "neutral";
  className?: string;
}) {
  if (current == null || previous == null || previous === 0) {
    return <span className={`text-xs text-muted ${className}`}>–</span>;
  }
  const pct = ((current - previous) / Math.abs(previous)) * 100;
  if (!isFinite(pct)) return <span className={`text-xs text-muted ${className}`}>–</span>;
  const up = pct >= 0;
  const color =
    direction === "neutral"
      ? "text-ink2"
      : (direction === "lower-better" ? !up : up)
        ? "text-good"
        : "text-crit";
  return (
    <span className={`tnum inline-flex items-center gap-0.5 text-xs font-medium ${color} ${className}`}>
      <span aria-hidden>{up ? "▲" : "▼"}</span>
      {fmtNum(Math.abs(pct), 1)}%
    </span>
  );
}

/** Tiny spend sparkline (admin client cards). */
export function Sparkline({ points, color = "var(--accent)" }: { points: number[]; color?: string }) {
  if (points.length < 2) return <div className="h-8" />;
  const w = 120;
  const h = 32;
  const max = Math.max(...points, 1);
  const step = w / (points.length - 1);
  const d = points.map((v, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(1)},${(h - (v / max) * (h - 4) - 2).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-full" preserveAspectRatio="none" aria-hidden>
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** `icon` is for sections that mean something at a glance (waiting, late, today); plain sections stay text only. */
export function SectionTitle({ children, right, icon, tone }: { children: ReactNode; right?: ReactNode; icon?: IconName; tone?: "crit" | "warn" | "good" }) {
  const t = useT();
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-ink">
        {icon && <Icon name={icon} className={`h-4 w-4 shrink-0 ${tone === "crit" ? "text-crit" : tone === "warn" ? "text-warn" : tone === "good" ? "text-good" : "text-muted"}`} />}
        {typeof children === "string" ? t(children) : children}
      </h2>
      {right}
    </div>
  );
}
