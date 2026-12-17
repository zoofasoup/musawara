// The log of one automation: newest first, each run with a status pill and what happened in plain words.
// Only the last four characters of the person's platform id are shown, never a name or message text (none is stored).

import { useCallback, useEffect, useState } from "react";
import { Btn, Empty, Nested, Pill, RowList, Sheet } from "../../components/kit";
import { CardSkeleton, ErrorState } from "../../components/ui";
import { T, useT } from "../../context/LangContext";
import { api } from "../../lib/api";
import { fmtDateTime } from "../../lib/format";
import { STATUS_NAME, reasonText, runTone, type Automation, type Run } from "../../lib/automationUi";

const PAGE = 50;
type Answer = { runs: Run[]; last_7_days: Record<string, number> };

export function RunsSheet({ automation, onClose }: { automation: Automation; onClose: () => void }) {
  const t = useT();
  const [runs, setRuns] = useState<Run[]>([]);
  const [week, setWeek] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [full, setFull] = useState(false);

  const load = useCallback(async (before?: number) => {
    if (before) setMore(true); else setLoading(true);
    setError(null);
    try {
      const r = await api<Answer>(`/admin/automations/${automation.id}/runs?limit=${PAGE}${before ? `&before=${before}` : ""}`);
      setRuns((cur) => (before ? [...cur, ...r.runs] : r.runs));
      if (!before) setWeek(r.last_7_days);
      setFull(r.runs.length === PAGE);
    } catch (e: any) {
      setError(e.message);
    }
    setLoading(false);
    setMore(false);
  }, [automation.id]);
  useEffect(() => { void load(); }, [load]);

  const count = (s: string) => week[s] ?? 0;
  return (
    <Sheet title="Run log" onClose={onClose}>
      <h2 className="text-lg font-semibold text-ink"><T>Run log</T></h2>
      <p className="mt-1 truncate text-sm text-ink2">{automation.name}</p>

      <p className="mt-4 text-xs text-muted"><T>Last 7 days</T></p>
      <div className="mt-1 grid grid-cols-3 gap-2">
        {(["sent", "skipped", "failed"] as const).map((s) => (
          <Nested key={s} title={STATUS_NAME[s]}>
            <p className="tnum text-3xl font-semibold text-ink">{count(s)}</p>
          </Nested>
        ))}
      </div>

      <div className="mt-4">
        {loading ? (
          <CardSkeleton lines={4} />
        ) : error && runs.length === 0 ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : runs.length === 0 ? (
          <Empty compact title="No runs yet" hint="A run is added each time someone triggers this automation." />
        ) : (
          <>
            <RowList>
              {runs.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Pill tone={runTone(r.status, r.reason)} size="sm">{STATUS_NAME[r.status]}</Pill>
                    <span className="tnum text-xs text-muted">{fmtDateTime(r.created_at)} · …{r.sender_ref.slice(-4)}</span>
                  </div>
                  <p className="text-sm text-ink2">{reasonText(r.status, r.reason, t)}</p>
                </li>
              ))}
            </RowList>
            {error && <p role="alert" className="mt-2 text-xs text-crit">{error}</p>}
            {full && <Btn tone="secondary" className="mt-3 w-full" loading={more} onClick={() => void load(runs[runs.length - 1].id)}>Load older runs</Btn>}
          </>
        )}
      </div>
      <Btn tone="ghost" className="mt-4 w-full" onClick={onClose}>Close</Btn>
    </Sheet>
  );
}
