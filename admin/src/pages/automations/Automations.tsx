// Automations for one client: answers that go out by themselves when someone comments a keyword, mentions or replies to a story,
// comments in a live, or writes a message. The list shows what each one does in plain words, whether it is on, how much it sent in
// the last 7 days and when it last ran. Create and edit are in a Sheet (AutomationSheet), the log in another (RunsSheet).

import { useEffect, useState } from "react";
import { PageHeader } from "../../components/PageHeader";
import { Btn, Empty, Pill, RowList, useNotify } from "../../components/kit";
import { Callout } from "../../components/Callout";
import { CardSkeleton, ErrorState } from "../../components/ui";
import { T, useT } from "../../context/LangContext";
import { api, useApi } from "../../lib/api";
import { fmtDateTime } from "../../lib/format";
import { CHANNEL_NAME, noRunEverSent, sentThisWeek, stepsSummary, triggerSummary, type Automation } from "../../lib/automationUi";
import { AutomationSheet } from "./AutomationSheet";
import { RunsSheet } from "./RunsSheet";
import { Switch } from "./Switch";

/** Sent in the last 7 days per automation (the list answer only carries the all-time total). null while loading or when it failed. */
function useWeek(list: Automation[] | undefined) {
  const [week, setWeek] = useState<Record<number, number | null>>({});
  const key = (list ?? []).map((a) => `${a.id}:${a.sent_total ?? 0}:${a.last_run_at ?? ""}`).join("|");
  useEffect(() => {
    let alive = true;
    const ids = (list ?? []).map((a) => a.id);
    void Promise.all(ids.map((id) =>
      api<{ last_7_days: Record<string, number> }>(`/admin/automations/${id}/runs?limit=1`).then((r) => [id, sentThisWeek(r.last_7_days)] as const).catch(() => [id, null] as const)
    )).then((pairs) => { if (alive) setWeek(Object.fromEntries(pairs)); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return week;
}

export function Automations({ clientId }: { clientId: number }) {
  const t = useT();
  const { notify, node } = useNotify();
  const list = useApi<{ automations: Automation[] }>(`/admin/automations?client_id=${clientId}`);
  const items = list.data?.automations;
  const week = useWeek(items);
  const [editing, setEditing] = useState<Automation | "new" | null>(null);
  const [log, setLog] = useState<Automation | null>(null);
  const [flipping, setFlipping] = useState<number | null>(null);

  const toggle = async (a: Automation, enabled: boolean) => {
    setFlipping(a.id);
    try {
      await api(`/admin/automations/${a.id}`, { method: "PUT", body: { enabled } });
      notify(enabled ? "Automation is on" : "Automation is off");
    } catch (e: any) {
      notify(e.message, "err");
    }
    setFlipping(null);
    list.reload();
  };
  const saved = (msg: string) => { setEditing(null); notify(msg); list.reload(); };

  return (
    <div className="mx-auto max-w-5xl">
      {node}
      <PageHeader
        title="Automations"
        subtitle="Answers that go out by themselves when someone comments, mentions, replies or writes."
        actions={items && items.length > 0 ? <Btn tone="primary" icon="plus" onClick={() => setEditing("new")}>New automation</Btn> : undefined}
      />

      {items && noRunEverSent(items) && (
        <Callout tone="info" title="Nothing has been sent yet" to="/settings/connections" className="mb-4">
          <T>Meta needs two things before messages go out: permission for the app to send messages and reply to comments, and the webhook that tells us when someone comments or writes. Until then runs are saved as skipped. Check both in Configuration, Connections.</T>
        </Callout>
      )}

      {list.loading ? (
        <CardSkeleton lines={4} />
      ) : list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : !items?.length ? (
        <Empty
          icon="mail"
          title="No automations yet"
          hint="An automation answers people for you, for example when someone comments a keyword on a post. Start from a recipe and change the words."
          action={<Btn tone="primary" icon="plus" onClick={() => setEditing("new")}>Create the first one</Btn>}
        />
      ) : (
        <RowList>
          {items.map((a) => {
            const w = week[a.id];
            return (
              <li key={a.id} className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:gap-6">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="min-w-0 break-words text-base font-semibold text-ink">{a.name}</p>
                    <Pill size="sm" dot={false}>{CHANNEL_NAME[a.channel]}</Pill>
                  </div>
                  <p className="mt-1 text-sm text-ink2">{triggerSummary(a, t)}</p>
                  <p className="mt-1 text-xs text-muted">{stepsSummary(a.actions.steps, t)} · {t("Daily limit")} {a.daily_limit}</p>
                </div>
                <dl className="flex gap-6">
                  <div>
                    <dt className="text-xs text-muted"><T>Sent, last 7 days</T></dt>
                    <dd className="tnum text-sm font-medium text-ink">{w == null ? "–" : w}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted"><T>Last run</T></dt>
                    <dd className="tnum text-sm text-ink">{a.last_run_at ? fmtDateTime(a.last_run_at) : t("Never")}</dd>
                  </div>
                </dl>
                <div className="flex items-center justify-between gap-3 md:justify-end">
                  <span className="flex items-center gap-2 text-xs text-ink2">
                    <Switch checked={a.enabled} disabled={flipping === a.id} onCheckedChange={(on) => void toggle(a, on)} label={`${a.name}: ${t(a.enabled ? "On" : "Off")}`} />
                    {t(a.enabled ? "On" : "Off")}
                  </span>
                  <span className="flex gap-2">
                    <Btn tone="secondary" size="sm" onClick={() => setLog(a)}>Log</Btn>
                    <Btn tone="secondary" size="sm" onClick={() => setEditing(a)}>Edit</Btn>
                  </span>
                </div>
              </li>
            );
          })}
        </RowList>
      )}

      {editing && <AutomationSheet clientId={clientId} automation={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={saved} />}
      {log && <RunsSheet automation={log} onClose={() => setLog(null)} />}
    </div>
  );
}
