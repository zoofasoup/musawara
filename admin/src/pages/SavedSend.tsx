// Send the sales that are already saved to Meta, without uploading the file again.
// The server rebuilds what can be sent from the database on every call (see worker/lib/savedSend.ts); this page only chooses
// test or live, and says why the other sales are left out.

import { useEffect, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { api, useApi } from "../lib/api";
import { fmtDayFull, fmtNum, fmtRp } from "../lib/format";
import { Callout } from "../components/Callout";
import { FormField } from "../components/FormField";
import { Segmented } from "../components/Segmented";
import { Btn, Panel, Pill, type Notify } from "../components/kit";

type Counts = { ready: number; waiting: number; edited: number; no_contact: number; too_old: number; before_cutoff: number; sent: number; earlier: number };
type Preview = { counts: Counts; bookings: number; people: number; value: number; list: Array<{ label: string; people: number; date: string; value: number }> };
type Answer = {
  dest: { dataset_id: string; sent_elsewhere_until: string | null; no_other_sender: number } | null;
  tokenOk: boolean;
  range: { from: string; to: string };
  test: Preview | null;
  live: Preview | null;
};

const people = (n: number) => `${fmtNum(n)} ${n === 1 ? "sale" : "sales"}`;

/** Why a saved sale is not in the "ready" group, one line per reason that applies. */
function reasons(c: Counts, live: boolean): Array<{ n: number; text: string; tone?: "warn" }> {
  return [
    { n: c.waiting, text: "have a phone number in the sheet, but their match keys are only saved at the next sheet sync (within the hour). Check again then.", tone: "warn" as const },
    { n: c.edited, text: "were edited by hand, so their match keys are not saved. Send them by uploading a file above.", tone: "warn" as const },
    { n: c.no_contact, text: "have no phone number or email, so Meta could not match them." },
    { n: c.too_old, text: "are older than 62 days, which Meta does not accept." },
    { n: c.before_cutoff, text: "were already sent by another tool (on or before the day set above)." },
    { n: c.sent, text: "were already sent to Meta from here." },
    { n: c.earlier, text: live ? "were sent but Meta has not confirmed them yet. They are not sent again." : "were already sent as a test." },
  ].filter((r) => r.n > 0);
}

export function SavedSend({ clientId, refreshKey, notify, onChanged }: { clientId: string; refreshKey: number; notify: Notify; onChanged: () => void }) {
  const [tick, setTick] = useState(0);
  const { data, loading, error, reload } = useApi<Answer>(clientId ? `/admin/conversions/saved-send?client_id=${clientId}&k=${refreshKey}-${tick}` : null);
  const [test, setTest] = useState(true);
  const [code, setCode] = useState("");
  const [until, setUntil] = useState("");
  const [none, setNone] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<string[] | null>(null);

  useEffect(() => {
    if (!data?.dest) return;
    setUntil(data.dest.sent_elsewhere_until ?? "");
    setNone(Boolean(data.dest.no_other_sender));
  }, [data?.dest?.sent_elsewhere_until, data?.dest?.no_other_sender]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveSender = async (body: { sent_elsewhere_until?: string | null; no_other_sender?: boolean }) => {
    try {
      await api(`/admin/conversions/settings/${clientId}/sender`, { method: "PUT", body });
      setTick((t) => t + 1);
    } catch (e: any) { notify(e.message, "err"); }
  };

  const preview = test ? data?.test : data?.live;
  const senderKnown = Boolean(until) || none;
  const canSend = Boolean(preview && preview.bookings > 0 && data?.tokenOk && (test ? code.trim() : senderKnown));

  const run = async () => {
    setConfirming(false);
    const log: string[] = [];
    let sent = 0, failed = 0, uncertain = 0, batch: number | undefined, remaining = 0;
    try {
      do {
        setProgress(`${test ? "Sending test events" : "Sending to Meta"}: ${sent} done`);
        const r = await api<{ sent: number; failed: number; uncertain: number; remaining: number; batch_id: number | null; error?: string }>("/admin/conversions/saved-send", {
          method: "POST",
          body: { client_id: Number(clientId), is_test: test, test_event_code: test ? code.trim() : null, batch_id: batch },
        });
        sent += r.sent; failed += r.failed; uncertain += r.uncertain; remaining = r.remaining; batch = r.batch_id ?? batch;
        if (r.error) log.push(r.error);
        if (r.failed || r.uncertain || (r.sent === 0 && r.remaining > 0)) break; // stop at the first refusal or when nothing moves
      } while (remaining > 0);
      log.unshift(`${test ? "Test" : "Live"}: ${sent} booking${sent === 1 ? "" : "s"} sent${failed ? `, ${failed} failed` : ""}${uncertain ? `, ${uncertain} unconfirmed` : ""}.`);
    } catch (e: any) {
      log.push(`Stopped: ${e.message}`);
      notify(e.message, "err");
    } finally {
      setProgress(null);
      setResult(log);
      setTick((t) => t + 1);
      onChanged();
    }
  };

  if (loading && !data) return <div className="h-24 skeleton rounded-xl" />;
  if (error) return <Callout tone="crit" compact>{error}</Callout>;
  if (!data) return null;
  if (!data.dest) {
    return <Callout tone="warn" compact>Choose where the events go first: in step 1 pick “Dashboard + Meta”, fill in the dataset, and press “Save as default”.</Callout>;
  }
  const c = preview?.counts;

  return (
    <div className="space-y-3">
      <Panel className="space-y-3 p-4">
        <p className="text-xs text-muted">
          Sends the sales saved here, one event per booking, to dataset <span className="font-mono text-ink2">{data.dest.dataset_id}</span>. Only sales from the last 62 days can be sent
          ({fmtDayFull(data.range.from)} to {fmtDayFull(data.range.to)}). Phone numbers are never stored; only their encrypted match keys.
        </p>
        {!data.tokenOk && <Callout tone="warn" compact>No Meta token yet. Add it once in Settings, Meta connection.</Callout>}

        <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
          <FormField label="Another tool already sent up to" hint="For example Ads Cuan. Sales on or before this day are left out, so nothing is counted twice." optional>
            <Input type="date" value={until} onChange={(e) => { setUntil(e.target.value); void saveSender({ sent_elsewhere_until: e.target.value || null }); }} className="sm:max-w-[12rem]" />
          </FormField>
          <label className="flex cursor-pointer items-start gap-2 self-end pb-1 text-xs text-ink2">
            <Checkbox checked={none} onCheckedChange={(v) => { setNone(Boolean(v)); void saveSender({ no_other_sender: Boolean(v) }); }} className="mt-0.5" />
            <span>No other tool sends this client's sales to Meta.</span>
          </label>
        </div>

        <div className="flex flex-wrap items-end gap-3 border-t border-border pt-3">
          <div className="text-xs text-muted">
            <p>Mode</p>
            <Segmented label="Test or live" value={test ? "test" : "live"} onChange={(k) => { setTest(k === "test"); setConfirming(false); setResult(null); }} options={[{ value: "test", label: "Test" }, { value: "live", label: "Live" }]} />
          </div>
          {test ? (
            <Input value={code} onChange={(e) => setCode(e.target.value.trim())} placeholder="Test event code, e.g. TEST12345" aria-label="Test event code" className="font-mono sm:max-w-xs" />
          ) : (
            <p className="text-xs text-warn">Live: events count for ads reporting and optimisation.</p>
          )}
        </div>
      </Panel>

      {preview && c && (
        <Panel className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={preview.bookings ? "good" : "neutral"} icon={preview.bookings ? "check" : undefined}>{fmtNum(preview.bookings)} booking{preview.bookings === 1 ? "" : "s"} ready</Pill>
            {preview.bookings > 0 && <span className="tnum text-xs text-ink2">{people(preview.people)} · {fmtRp(preview.value)}</span>}
          </div>
          {reasons(c, !test).length > 0 && (
            <ul className="space-y-1 text-xs text-ink2">
              {reasons(c, !test).map((r) => (
                <li key={r.text} className={r.tone === "warn" ? "text-warn" : undefined}><b className="tnum">{fmtNum(r.n)}</b> {r.n === 1 ? "sale" : "sales"} {r.text}</li>
              ))}
            </ul>
          )}
          {preview.list.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[420px] text-left text-xs">
                <thead className="border-b border-border text-muted"><tr><th className="px-3 py-2">Who</th><th className="px-3 py-2">Date</th><th className="px-3 py-2 text-right">People</th><th className="px-3 py-2 text-right">Value</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {preview.list.slice(0, 12).map((b, i) => (
                    <tr key={i}><td className="px-3 py-2 text-ink">{b.label}</td><td className="tnum px-3 py-2 text-ink2">{fmtDayFull(b.date)}</td><td className="tnum px-3 py-2 text-right text-ink2">{b.people}</td><td className="tnum px-3 py-2 text-right text-ink2">{fmtRp(b.value)}</td></tr>
                  ))}
                </tbody>
              </table>
              {preview.bookings > 12 && <p className="border-t border-border px-3 py-2 text-xs text-muted">Showing the 12 newest of {fmtNum(preview.bookings)}.</p>}
            </div>
          )}

          {progress ? (
            <p className="tnum text-xs text-muted">{progress}. Keep this tab open.</p>
          ) : confirming ? (
            <div className="space-y-3 rounded-xl border border-[var(--accent)]/40 p-3.5">
              <p className="text-sm font-medium text-ink">Send {fmtNum(preview.bookings)} {test ? "test " : ""}event{preview.bookings === 1 ? "" : "s"} worth {fmtRp(preview.value)} to dataset {data.dest.dataset_id}?</p>
              <p className="text-xs text-muted">{test ? "Test mode: events appear only in Events Manager, Test events." : "Live: Meta will use them for reporting and optimisation. This cannot be undone from here."} Bookings already sent are skipped.</p>
              <div className="flex gap-2"><Btn tone="primary" icon="check" onClick={run}>Confirm</Btn><Btn tone="ghost" onClick={() => setConfirming(false)}>Cancel</Btn></div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Btn tone="primary" disabled={!canSend} onClick={() => { setResult(null); setConfirming(true); }}>
                {preview.bookings === 0 ? "Nothing to send" : test ? `Send ${preview.bookings} test event${preview.bookings === 1 ? "" : "s"}` : `Send ${preview.bookings} to Meta`}
              </Btn>
              {!test && !senderKnown && preview.bookings > 0 && <p className="text-xs text-warn">Say above whether another tool also sends these sales (a date, or “no other tool”), then you can send.</p>}
              {test && !code.trim() && preview.bookings > 0 && <p className="text-xs text-muted">Add the test event code from Events Manager to send a test.</p>}
            </div>
          )}
          {result && <Panel className="space-y-1 p-3.5 text-xs">{result.map((l, i) => <p key={i} className={l.startsWith("Stopped") ? "text-crit" : "text-ink"}>{l}</p>)}</Panel>}
        </Panel>
      )}
      <div className="flex justify-end"><Btn tone="ghost" onClick={() => { setTick((t) => t + 1); reload(); }}>Check again</Btn></div>
    </div>
  );
}
