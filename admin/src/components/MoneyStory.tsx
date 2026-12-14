// The top of a client's Ringkasan: did the ads pay off in this period? One sentence ("Rp X on ads → Y leads → Z sales worth Rp W")
// and one row of KpiCards: ad spend, leads, sales, ROAS, CPA and, when the client's margin is set, profit after ads.
// Used for every client, Meta-only (ClientSummary) and marketplace (PlatformOverview), so both answer the same question the same way.
import { fmtNum, fmtRp } from "../lib/format";
import { KpiCard } from "./KpiCard";

export type MoneyTotals = {
  /** Every ad rupiah of the period (all platforms). */
  spend: number;
  /** Leads from the ads; null where the source has no leads (marketplace views). */
  leads: number | null;
  /** Number of sales and their value. */
  purchases: number;
  value: number;
};

type Note = { text: string; tone?: "good" | "crit" | "muted" };

const times = (v: number | null) => (v == null ? "–" : `${fmtNum(v, 2)}x`);
const ratio = (a: number, b: number) => (a > 0 && b > 0 ? a / b : null);

/** Profit after ads: what the margin leaves of the sales, minus the ad spend. Other costs are not in it. */
export function profitOf(t: MoneyTotals, marginPct: number | null) {
  return marginPct ? (t.value * marginPct) / 100 - t.spend : null;
}

export function MoneyStory({
  now,
  before,
  targetCpa,
  marginPct,
  compare,
  loading,
  salesLabel = "Sales",
  spendNote,
}: {
  now: MoneyTotals | null;
  before: MoneyTotals | null;
  targetCpa: number | null;
  marginPct: number | null;
  /** false = comparison switched off: no delta lines. */
  compare: boolean;
  loading?: boolean;
  salesLabel?: string;
  /** A short line under Ad spend, e.g. what of it was Meta. */
  spendNote?: Note;
}) {
  const t = now;
  const p = compare ? before : null;
  const cpa = t ? ratio(t.spend, t.purchases) : null;
  const roas = t ? ratio(t.value, t.spend) : null;
  const cpl = t && t.leads != null ? ratio(t.spend, t.leads) : null;
  const profit = t ? profitOf(t, marginPct) : null;

  // Break-even ROAS: with a margin it is 1 / margin; without one, average sale / the most a sale may cost (target CPA).
  const need = marginPct ? 100 / marginPct : targetCpa && t && t.purchases > 0 ? t.value / t.purchases / targetCpa : null;
  const roasNote: Note | undefined = !need ? undefined
    : roas != null && roas >= need ? { text: `Above the ${fmtNum(need, 1)}x needed`, tone: "good" }
    : { text: `Needs ${fmtNum(need, 1)}x to break even`, tone: roas != null ? "crit" : "muted" };
  const cpaNote: Note | undefined = !targetCpa ? undefined
    : cpa == null ? { text: `Target ${fmtRp(targetCpa)}`, tone: "muted" }
    : cpa <= targetCpa ? { text: `On target (${fmtRp(targetCpa)})`, tone: "good" }
    : { text: `${fmtNum((cpa / targetCpa - 1) * 100)}% over target ${fmtRp(targetCpa)}`, tone: "crit" };

  const cards = [
    { label: "Ad spend", value: t ? fmtRp(t.spend) : "–", cur: t?.spend, prev: p?.spend, prevText: p ? fmtRp(p.spend) : undefined, dir: "neutral" as const, note: spendNote },
    ...(t?.leads != null
      ? [{ label: "Leads", value: fmtNum(t.leads), cur: t.leads, prev: p?.leads, prevText: p?.leads != null ? fmtNum(p.leads) : undefined, dir: "higher-better" as const, note: cpl != null ? { text: `CPL ${fmtRp(cpl)}`, tone: "muted" as const } : undefined }]
      : []),
    { label: salesLabel, value: t ? fmtRp(t.value) : "–", cur: t?.value, prev: p?.value, prevText: p ? fmtRp(p.value) : undefined, dir: "higher-better" as const, note: t ? { text: `${fmtNum(t.purchases)} ${t.purchases === 1 ? "purchase" : "purchases"}`, tone: "muted" as const } : undefined },
    { label: "ROAS", value: times(roas), cur: roas, prev: p ? ratio(p.value, p.spend) : undefined, prevText: p ? times(ratio(p.value, p.spend)) : undefined, dir: "higher-better" as const, note: roasNote },
    { label: "CPA", value: fmtRp(cpa), cur: cpa, prev: p ? ratio(p.spend, p.purchases) : undefined, prevText: p ? fmtRp(ratio(p.spend, p.purchases)) : undefined, dir: "lower-better" as const, note: cpaNote },
    ...(marginPct
      ? [{ label: "Profit after ads", value: fmtRp(profit), cur: profit, prev: p ? profitOf(p, marginPct) : undefined, prevText: p ? fmtRp(profitOf(p, marginPct)) : undefined, dir: "higher-better" as const, note: { text: `${fmtNum(marginPct, 1)}% margin of sales − ad spend`, tone: (profit ?? 0) < 0 ? ("crit" as const) : ("muted" as const) } }]
      : []),
  ];
  const dense = cards.some((c) => c.value.length > 13);

  return (
    <div className="grid gap-3">
      {t && !loading && (
        <p className="text-sm text-ink2" aria-live="polite">
          <span className="tnum font-semibold text-ink">{fmtRp(t.spend)}</span> on ads
          {t.leads != null && <> → <span className="tnum font-semibold text-ink">{fmtNum(t.leads)}</span> {t.leads === 1 ? "lead" : "leads"}</>}
          {" → "}<span className="tnum font-semibold text-ink">{fmtNum(t.purchases)}</span> {t.purchases === 1 ? "sale" : "sales"} worth{" "}
          <span className="tnum font-semibold text-ink">{fmtRp(t.value)}</span>
          {profit != null && <>, <span className={`tnum font-semibold ${profit < 0 ? "text-crit" : "text-good"}`}>{profit < 0 ? `${fmtRp(-profit)} loss` : `${fmtRp(profit)} profit`}</span> after ads</>}.
        </p>
      )}
      <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${cards.length > 4 ? "xl:grid-cols-3" : "xl:grid-cols-4"}`}>
        {cards.map((c) => (
          <KpiCard key={c.label} label={c.label} value={c.value} current={c.cur} previous={c.prev} previousText={c.prevText} direction={c.dir} note={c.note} compare={compare} dense={dense} loading={loading} />
        ))}
      </div>
    </div>
  );
}
