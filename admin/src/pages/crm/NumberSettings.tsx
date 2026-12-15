// Per-number settings on the Numbers page (Owners only; the CRM proxy refuses /settings and /export to everyone else):
// the daily limit on messages to people who never wrote, the greeting and away message, and data export.
// The rules live in the gateway (wa-crm rules.js); this screen only edits them.

import { useEffect, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Callout } from "../../components/Callout";
import { FormField, FormGrid } from "../../components/FormField";
import { Btn, Nested, type Notify } from "../../components/kit";
import { Skeleton } from "../../components/ui";
import { T } from "../../context/LangContext";
import { api } from "../../lib/api";
import { classify } from "./inbox/util";

export type LimitUsage = { used: number; limit: number | null; remaining: number | null; resets_at: number };
type Settings = {
  tz_offset_min: number;
  limit: { enabled: boolean; start: number; step: number; max: number; since: number };
  greeting: { enabled: boolean; text: string };
  away: { enabled: boolean; text: string; days: number[]; start: string; end: string };
};

/** The written ban-risk notice. Shown on the Numbers page and before a broadcast. */
export const BAN_RISK =
  "This CRM connects to WhatsApp the way WhatsApp Web does, not through Meta's official API. WhatsApp can limit or block any number at any time, especially after messages to people who do not know the business or after spam reports. The daily limit lowers that risk but cannot remove it, and a blocked number and its chats may not come back.";

// Starting texts, filled in when a reply is switched on with no text yet (the team edits them).
const GREETING_EXAMPLE = "Halo {nama}, terima kasih sudah menghubungi kami. Tim kami akan segera membalas.";
const AWAY_EXAMPLE = "Halo {nama}, kami sedang di luar jam kerja (Senin–Jumat 08.00–17.00). Pesan Anda akan kami balas di jam kerja berikutnya.";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Toggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: string }) {
  return (
    <label className="inline-flex min-h-11 md:min-h-8 items-center gap-2 text-sm text-ink">
      <Checkbox checked={on} onCheckedChange={(v) => onChange(v === true)} />
      <T>{children}</T>
    </label>
  );
}

export function NumberSettings({ accountId, notify }: { accountId: number; notify: Notify }) {
  const [s, setS] = useState<Settings | null>(null);
  const [usage, setUsage] = useState<LimitUsage | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Every call names this card's number, whichever number is open in the CRM (the header wins over ?account= at the gateway).
  const path = (p: string) => `${p}${p.includes("?") ? "&" : "?"}account=${accountId}`;
  const crm = <R,>(p: string, opts?: { method?: string; body?: unknown }) => api<R>("/crm" + p, { ...opts, headers: { "X-WA-Account": String(accountId) } });

  const load = () => {
    setLoadError(null);
    crm<{ settings: Settings; usage: LimitUsage }>("/settings")
      .then((r) => { setS(r.settings); setUsage(r.usage); })
      .catch((e) => setLoadError(classify(e).message));
  };
  useEffect(load, [accountId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loadError) return <Callout tone="crit" compact action={<Btn size="sm" tone="ghost" onClick={load}>Retry</Btn>}>{loadError}</Callout>;
  if (!s) return <Skeleton className="h-40 w-full" />;

  const set = <K extends keyof Settings>(k: K, v: Partial<Settings[K]>) => setS({ ...s, [k]: { ...(s[k] as object), ...v } } as Settings);

  async function save() {
    setSaving(true);
    setProblem(null);
    try {
      const r = await crm<{ settings: Settings; usage: LimitUsage }>("/settings", { method: "PUT", body: { limit: s!.limit, greeting: s!.greeting, away: s!.away } });
      setS(r.settings);
      setUsage(r.usage);
      notify("Settings saved.");
    } catch (e) {
      setProblem(classify(e).message);
    } finally {
      setSaving(false);
    }
  }

  const day = (d: number, on: boolean) => set("away", { days: on ? [...s.away.days, d].sort() : s.away.days.filter((x) => x !== d) });
  const num = (v: string) => Math.max(0, Math.round(Number(v) || 0));

  return (
    <div className="space-y-4">
      <Nested title="Daily limit for new people">
        <p className="text-xs text-ink2">
          <T>Messages to people who never wrote to this number (broadcasts and new chats by number). Replies to people who wrote are never limited. These numbers are a guess, not a safe level.</T>
        </p>
        {usage && (
          <p className="mt-2 text-sm text-ink">
            {usage.limit === null ? <T>No limit is set.</T> : <><b className="tnum">{usage.used}</b> / <b className="tnum">{usage.limit}</b> <T>used today.</T></>}
          </p>
        )}
        <Toggle on={s.limit.enabled} onChange={(v) => set("limit", { enabled: v })}>Limit messages to new people</Toggle>
        {s.limit.enabled && (
          <FormGrid className="mt-2 sm:grid-cols-3">
            <FormField label="First day"><Input type="number" min={1} inputMode="numeric" value={s.limit.start} onChange={(e) => set("limit", { start: num(e.target.value) })} /></FormField>
            <FormField label="More each day"><Input type="number" min={0} inputMode="numeric" value={s.limit.step} onChange={(e) => set("limit", { step: num(e.target.value) })} /></FormField>
            <FormField label="Most per day"><Input type="number" min={1} inputMode="numeric" value={s.limit.max} onChange={(e) => set("limit", { max: num(e.target.value) })} /></FormField>
          </FormGrid>
        )}
      </Nested>

      <Nested title="Greeting">
        <p className="text-xs text-ink2"><T>Sent when someone writes and nobody on the team wrote to them yet that day. At most one automatic reply per person per day.</T></p>
        <Toggle on={s.greeting.enabled} onChange={(v) => set("greeting", { enabled: v, text: v && !s.greeting.text.trim() ? GREETING_EXAMPLE : s.greeting.text })}>Send a greeting</Toggle>
        {s.greeting.enabled && (
          <FormField label="Greeting text" hint="{nama} becomes the contact's name.">
            <Textarea rows={3} maxLength={1000} value={s.greeting.text} onChange={(e) => set("greeting", { text: e.target.value })} />
          </FormField>
        )}
      </Nested>

      <Nested title="Away message">
        <p className="text-xs text-ink2"><T>Sent instead of the greeting when someone writes outside working hours (local time, WIB).</T></p>
        <Toggle on={s.away.enabled} onChange={(v) => set("away", { enabled: v, text: v && !s.away.text.trim() ? AWAY_EXAMPLE : s.away.text })}>Send an away message outside working hours</Toggle>
        {s.away.enabled && (
          <div className="space-y-3">
            <div>
              <p className="mb-1 text-xs font-medium text-ink2"><T>Working days</T></p>
              <div className="flex flex-wrap gap-x-4">
                {DAYS.map((d, i) => (
                  <label key={d} className="inline-flex min-h-11 md:min-h-8 items-center gap-2 text-sm text-ink">
                    <Checkbox checked={s.away.days.includes(i)} onCheckedChange={(v) => day(i, v === true)} />
                    <T>{d}</T>
                  </label>
                ))}
              </div>
            </div>
            <FormGrid>
              <FormField label="Opens"><Input type="time" value={s.away.start} onChange={(e) => set("away", { start: e.target.value })} /></FormField>
              <FormField label="Closes"><Input type="time" value={s.away.end} onChange={(e) => set("away", { end: e.target.value })} /></FormField>
            </FormGrid>
            <FormField label="Away text" hint="{nama} becomes the contact's name.">
              <Textarea rows={3} maxLength={1000} value={s.away.text} onChange={(e) => set("away", { text: e.target.value })} />
            </FormField>
          </div>
        )}
      </Nested>

      {problem && <Callout tone="crit" compact>{problem}</Callout>}
      <Btn tone="primary" icon="check" loading={saving} onClick={save}>Save settings</Btn>

      <Nested title="Export data">
        <p className="text-xs text-ink2"><T>CSV files that open in Excel or Google Sheets. They hold personal data: keep them somewhere safe.</T></p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn tone="secondary" icon="database" onClick={() => window.open(`/api/crm${path("/export/contacts.csv")}`, "_blank", "noopener")}>Contacts</Btn>
          <Btn tone="secondary" icon="database" onClick={() => window.open(`/api/crm${path("/export/messages.csv")}`, "_blank", "noopener")}>Chats</Btn>
          <Btn tone="secondary" icon="database" onClick={() => window.open(`/api/pipeline/export.csv?account=${accountId}`, "_blank", "noopener")}>Pipeline</Btn>
        </div>
      </Nested>
    </div>
  );
}
