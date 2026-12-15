import { Delta, Skeleton } from "./ui";
import { Nested } from "./kit";
import { useT } from "../context/LangContext";
import { JargonHint } from "./JargonHint";
import { jargonFor } from "../lib/jargon";
import { Icon, type IconName } from "./icons";

/** A small glyph per kind of number, so a row of cards can be told apart at a glance. Labels with no entry stay text only. */
const GLYPH: Record<string, IconName> = {
  "Total spend": "spend", "Ad spend": "spend", Spend: "spend", Leads: "users", Purchases: "tag", Sales: "tag", ROAS: "chart", CPA: "chart", CPL: "chart", "Open alerts": "alert", Reach: "eye", Clicks: "link",
};

export function KpiCard({
  label,
  value,
  current,
  previous,
  direction,
  loading,
  flat,
  bare,
  dense,
  note,
  previousText,
  compare = true,
}: {
  label: string;
  value: string;
  current: number | null | undefined;
  previous: number | null | undefined;
  direction: "higher-better" | "lower-better" | "neutral";
  loading?: boolean;
  /** Cell inside a metrics strip: no own border/radius, the strip draws the dividers. */
  flat?: boolean;
  /** One of several stats inside a shared card: just label and number, no box of its own. */
  bare?: boolean;
  /** Smaller numbers for every stat in the block, chosen by the caller when any value is long, so sizes stay uniform. */
  dense?: boolean;
  /** One short line under the delta, e.g. "Target Rp 1 jt", coloured by `tone`. */
  note?: { text: string; tone?: "good" | "crit" | "muted" };
  /** The comparison period's value, formatted, shown as "vs Rp 24.103.000". */
  previousText?: string;
  /** false = comparison switched off: no delta line. */
  compare?: boolean;
}) {
  const t = useT();
  // Terms like CPA or ROAS get a tap-to-open plain explanation, for the team and the client portal alike.
  const glyph = GLYPH[label];
  const hint = jargonFor(label) ? <JargonHint term={label} /> : null;
  const named = (translate: boolean) => glyph ? <span className="flex items-center gap-1"><Icon name={glyph} className="h-3.5 w-3.5 shrink-0" />{translate ? t(label) : label}{hint}</span> : null;
  const box = "border-b border-r border-border bg-surface px-3 py-3";
  const body = loading ? (
    <>
      <Skeleton className="h-6 w-24" />
      <Skeleton className="mt-2 h-3 w-12" />
    </>
  ) : (
    <>
      {/* never truncate a number: long amounts get a smaller size, and may wrap after "Rp" on narrow cards */}
      <p key={value} className={`swap-in tnum font-semibold leading-tight text-ink ${dense ? "text-base" : value.length > 15 ? "text-base" : value.length > 12 ? "text-lg" : "text-xl"}`} title={value}>
        {value}
      </p>
      {compare && (
        <div className="mt-1 flex flex-wrap items-baseline gap-x-1">
          <Delta current={current} previous={previous} direction={direction} />
          <span className="tnum text-xs text-muted">{previousText ? `vs ${previousText}` : "vs prev."}</span>
        </div>
      )}
      {note && (
        <p className={`mt-1 text-xs font-medium ${note.tone === "good" ? "text-good" : note.tone === "crit" ? "text-crit" : "text-muted"}`}>{note.text}</p>
      )}
    </>
  );
  if (bare) {
    return (
      <div className="min-w-0">
        <p className="mb-1 flex items-center gap-1 text-xs font-medium text-muted">{named(false) ?? <>{label}{hint}</>}</p>
        {body}
      </div>
    );
  }
  // The report strip (printed) keeps joined cells; everywhere else a stat is a nested card.
  if (flat) {
    return (
      <div className={box}>
        <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-muted">{label}{hint}</p>
        <div className="mt-1">{body}</div>
      </div>
    );
  }
  return <Nested title={named(true) ?? (hint ? <span className="flex items-center gap-1">{t(label)}{hint}</span> : label)}>{body}</Nested>;
}
