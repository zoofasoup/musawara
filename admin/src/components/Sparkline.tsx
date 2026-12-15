// A tiny line of one number over time, no axes: only the shape, so a row can say "going up or down" at a glance.
// The last point gets a dot. Colour comes from the caller (a client's brand colour) or defaults to the muted ink.
export function Sparkline({ values, color = "var(--color-ink2)", label, className = "h-6 w-20" }: { values: number[]; color?: string; label: string; className?: string }) {
  if (values.length < 2 || values.every((v) => v === 0)) return <span className="text-xs text-muted" aria-label={label}>–</span>;
  const W = 80, H = 24, PAD = 3;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => [PAD + (i * (W - PAD * 2)) / (values.length - 1), H - PAD - ((v - min) / span) * (H - PAD * 2)] as const);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label={label} fill="none">
      <polyline points={line} stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r="2" fill={color} />
    </svg>
  );
}
