// Time on one task (audit roadmap PR 14): start / stop a timer or type minutes, with what was logged so far. Lives in the task sheet.
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Btn, ConfirmBtn, useNotify } from "./kit";
import { ErrorState } from "./ui";
import { useAuth } from "../context/AuthContext";
import { useT } from "../context/LangContext";
import { api, useApi } from "../lib/api";

type Entry = { id: number; user_id: number; user_name: string; minutes: number; day: string; note: string };
type Data = { entries: Entry[]; total_minutes: number; running: { id: number; task_id: number; started_at: string } | null };

/** 90 → "1h 30m", 45 → "45m", 0 → "0m". */
export const fmtMinutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`);
const elapsed = (stamp: string) => Math.max(0, Math.floor((Date.now() - Date.parse(stamp.replace(" ", "T") + "Z")) / 60000));

export function TimeBox({ taskId, onChange }: { taskId: number; onChange?: () => void }) {
  const t = useT();
  const { user } = useAuth();
  const data = useApi<Data>(`/admin/time?task_id=${taskId}`);
  const { notify, node } = useNotify();
  const [minutes, setMinutes] = useState("");
  const [, tick] = useState(0);
  const running = data.data?.running?.task_id === taskId ? data.data.running : null;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => tick((n) => n + 1), 30_000);
    return () => window.clearInterval(id);
  }, [running]);
  if (data.error) return <ErrorState message={data.error} onRetry={data.reload} />;

  const act = async (fn: () => Promise<unknown>) => {
    try { await fn(); data.reload(); onChange?.(); } catch (e: any) { notify(e.message, "err"); }
  };
  const add = () => {
    const n = Number(minutes);
    if (!Number.isInteger(n) || n < 1) return;
    void act(async () => { await api("/admin/time", { body: { task_id: taskId, minutes: n } }); setMinutes(""); });
  };
  const entries = data.data?.entries ?? [];

  return (
    <section aria-label={t("Time")} className="space-y-2">
      {node}
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-medium text-ink">{t("Time")} <span className="tnum font-normal text-muted">{fmtMinutes(data.data?.total_minutes ?? 0)}</span></h3>
        {running
          ? <Btn size="sm" tone="primary" onClick={() => void act(() => api("/admin/time/stop", { body: {} }))}>{t("Stop")} · {fmtMinutes(elapsed(running.started_at))}</Btn>
          : <Btn size="sm" onClick={() => void act(() => api("/admin/time/start", { body: { task_id: taskId } }))}>{t("Start timer")}</Btn>}
        <form className="ml-auto flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Input type="number" inputMode="numeric" min={1} max={1440} aria-label={t("Minutes")} placeholder={t("Minutes")} className="w-24" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          <Btn size="sm" type="submit" disabled={!minutes}>{t("Log")}</Btn>
        </form>
      </div>
      {entries.length > 0 && (
        <ul className="divide-y divide-border/70 rounded-xl bg-surface2/60 text-sm">
          {entries.slice(0, 8).map((e) => (
            <li key={e.id} className="flex items-center gap-2 px-3 py-1.5">
              <span className="tnum w-14 shrink-0 text-ink">{fmtMinutes(e.minutes)}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-ink2">{e.user_name} · {e.day}{e.note ? ` · ${e.note}` : ""}</span>
              {(e.user_id === user?.id || user?.staff_role === "owner") && <ConfirmBtn label={t("Delete")} confirmLabel={t("Delete entry")} icon="trash" onConfirm={() => void act(() => api(`/admin/time/${e.id}`, { method: "DELETE" }))} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
