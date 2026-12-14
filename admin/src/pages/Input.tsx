// Data input: everything the team types or uploads for one client, in one place (audit 2026-12-12, PR 7).
// Ad spend typed by hand, a marketplace ad report, and the sales upload. The numbers themselves are read on the
// client's Overview; this page only shows what was entered, so it can be checked or removed.
// Cost is always for one client (owner decision): there is no company-wide option.

import { NativeSelect } from "@/components/ui/native-select";
import { Input as TextInput } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSearchParams } from "react-router-dom";
import { useState } from "react";
import { ClientFilter } from "../components/ClientFilter";
import { PageHeader } from "../components/PageHeader";
import { useClientScope } from "../context/ClientScope";
import { api, useApi } from "../lib/api";
import { todayJakarta } from "../lib/dates";
import { useSharedRange } from "../lib/range";
import { fmtDigits, fmtDayFull, fmtRp } from "../lib/format";
import { RangeBar } from "../components/RangeBar";
import { AdReportImport } from "../components/AdReportImport";
import { CardSkeleton, ErrorState, SectionTitle } from "../components/ui";
import { Btn, ConfirmBtn, Empty, RowList } from "../components/kit";
import { useCan } from "../lib/can";
import { useT } from "../context/LangContext";
import { Conversions } from "./Conversions";

const SOURCES = [
  { key: "shopee", label: "Shopee" },
  { key: "tiktok", label: "TikTok" },
  { key: "tokopedia", label: "Tokopedia" },
  { key: "other", label: "Other" },
];
const label = (key: string) => (key === "meta" ? "Meta Ads" : SOURCES.find((s) => s.key === key)?.label ?? key);

type Entry = { id: number; source: string; category: string; date: string; amount: number; note: string | null };
type Part = "spend" | "report" | "sales";

export function Input() {
  const t = useT();
  const can = useCan();
  const { clientId, clients, loading: clientsLoading, error: clientsError, reload: reloadClients } = useClientScope();
  const client = clients.find((c) => c.id === clientId);
  const [params, setParams] = useSearchParams();
  const parts: Part[] = ["spend", "report", ...(can("sales") ? (["sales"] as const) : [])];
  const asked = params.get("tab") as Part | null;
  const part: Part = asked && parts.includes(asked) ? asked : "spend";

  return (
    <div className="space-y-6">
      <PageHeader title="Data input" subtitle="Enter ad spend, import ad reports and upload sales for the chosen client." actions={<ClientFilter />} />
      {!clients.length && clientsError ? (
        <ErrorState message={clientsError} onRetry={reloadClients} />
      ) : !clients.length && clientsLoading ? (
        <CardSkeleton lines={3} />
      ) : !client ? (
        <Empty icon="building" title="Choose a client first" hint="Every cost and sale belongs to one client. Pick one at the top right." />
      ) : (
        <>
          <Tabs value={part} onValueChange={(v) => setParams({ tab: String(v) }, { replace: true })}>
            <TabsList>
              <TabsTrigger value="spend" className="flex-none px-4">{t("Ad spend")}</TabsTrigger>
              <TabsTrigger value="report" className="flex-none px-4">{t("Ad report")}</TabsTrigger>
              {parts.includes("sales") && <TabsTrigger value="sales" className="flex-none px-4">{t("Sales")}</TabsTrigger>}
            </TabsList>
          </Tabs>
          {part === "spend" && <TypedSpend key={client.id} client={client} />}
          {part === "report" && <AdReportImport key={client.id} client={client} onSaved={() => undefined} />}
          {part === "sales" && <Conversions key={client.id} clientId={client.id} />}
        </>
      )}
    </div>
  );
}

/** Marketplace spend typed by hand, and the entries in the chosen period so a typo can be removed. */
function TypedSpend({ client }: { client: { id: number; name: string } }) {
  const period = useSharedRange();
  const { range } = period;
  const [error, setError] = useState("");
  const [form, setForm] = useState({ source: "shopee", category: "ads", date: todayJakarta(), amount: "", note: "" });
  const entries = useApi<{ entries: Entry[] }>(`/admin/spend/entries?from=${range.from}&to=${range.to}&client_id=${client.id}`);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api("/admin/spend/entries", { body: { ...form, client_id: client.id, amount: Number(form.amount) } });
      setForm({ ...form, amount: "", note: "" });
      entries.reload();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function remove(id: number) {
    await api(`/admin/spend/entries/${id}`, { method: "DELETE" });
    entries.reload();
  }

  return (
    <div className="space-y-6">
      <div>
        <SectionTitle>Add marketplace spend</SectionTitle>
        <form onSubmit={add} className="flex flex-wrap gap-2">
          <NativeSelect value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} aria-label="Source">
            {SOURCES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </NativeSelect>
          <NativeSelect value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} aria-label="Category">
            <option value="ads">Ads</option>
            <option value="fee">Fees</option>
          </NativeSelect>
          <TextInput className="w-auto" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} aria-label="Date" />
          <TextInput type="text" required inputMode="numeric" value={fmtDigits(form.amount)} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/\D/g, "") })} placeholder="Amount (Rp)" aria-label="Amount in Rupiah" className="w-full sm:w-40" />
          <TextInput value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Note" aria-label="Note" maxLength={200} className="w-full sm:w-auto sm:flex-1" />
          <Btn tone="primary" type="submit">Add</Btn>
        </form>
        {error && <p role="alert" className="mt-2 text-xs text-crit">{error}</p>}
        <p className="mt-2 text-xs text-muted">Meta spend comes in by itself every hour. See the totals on the client's Overview.</p>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle>Entered for {client.name}</SectionTitle>
          <RangeBar value={period} compare={false} />
        </div>
        {entries.error ? (
          <ErrorState message={entries.error} onRetry={entries.reload} />
        ) : entries.loading && !entries.data ? (
          <CardSkeleton lines={3} />
        ) : entries.data?.entries.length ? (
          <RowList>
            {entries.data.entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="tnum block text-ink">{fmtRp(e.amount)} · {label(e.source)} · {e.category === "fee" ? "fees" : "ads"}</span>
                  <span className="block truncate text-xs text-muted">{fmtDayFull(e.date)}{e.note ? ` · ${e.note}` : ""}</span>
                </span>
                <ConfirmBtn label="Delete" onConfirm={() => void remove(e.id)} />
              </li>
            ))}
          </RowList>
        ) : (
          <Empty compact title="Nothing entered in this period" hint="Add Shopee, TikTok or Tokopedia spend above, or import a report." />
        )}
      </div>
    </div>
  );
}
