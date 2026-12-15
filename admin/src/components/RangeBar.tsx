// Date range and "compare to": the one date filter of every page that shows numbers over time. The range is shared
// (lib/range.ts), so moving between pages keeps the chosen period. Pages whose server picks its own comparison pass
// compare={false} and get the date picker alone.
import type { ReactNode } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import type { CompareMode } from "../lib/dates";
import { fmtDayFull } from "../lib/format";
import type { SharedRange } from "../lib/range";
import { DateRangePicker } from "./DateRangePicker";

/** `actions` (phones only) sit at the end of the compare row, so the page needs no third row of big buttons. */
export function RangeBar({ value, compare: withCompare = true, actions }: { value: SharedRange; compare?: boolean; actions?: ReactNode }) {
  const { range, setRange, mode, setMode, custom, setCustom, compare } = value;
  return (
    <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center md:justify-end md:gap-x-3 md:gap-y-1">
      {/* phones: the period and the comparison sit side by side, so the pair costs one row */}
      <div className="flex items-center gap-2 md:contents">
        <div className="min-w-0 flex-1 md:flex-none"><DateRangePicker value={range} onChange={setRange} /></div>
        {withCompare && <label className="flex shrink-0 items-center gap-1 text-xs text-muted">
          <span className="hidden md:inline">Compare</span>
          <NativeSelect size="sm" value={mode} onChange={(e) => setMode(e.target.value as CompareMode)} aria-label="Compare to" className="w-32 md:w-auto">
            <option value="prev">Previous period</option>
            <option value="month">Previous month</option>
            <option value="year">Previous year</option>
            <option value="custom">Custom range…</option>
            <option value="off">Off</option>
          </NativeSelect>
        </label>}
      </div>
      {withCompare && mode === "custom" && <DateRangePicker value={custom} onChange={setCustom} />}
      <div className="flex items-center gap-2 md:contents">
        {withCompare && compare ? (
          <span className="tnum min-w-0 flex-1 truncate px-1 text-xs text-muted md:w-full md:flex-none md:px-0 md:text-right">
            vs {fmtDayFull(compare.from)} – {fmtDayFull(compare.to)}
          </span>
        ) : <span className="flex-1 md:hidden" />}
        {actions && <div className="flex shrink-0 items-center gap-2 md:hidden">{actions}</div>}
      </div>
    </div>
  );
}
