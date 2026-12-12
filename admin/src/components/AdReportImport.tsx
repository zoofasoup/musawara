// Bring daily ad cost in from a marketplace report: pick the file, check what was read, then save. The file stays in the browser.
import { useRef, useState } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import { api, ApiError } from "../lib/api";
import { parseAdReport, parseShopeeCsv, type AdDay } from "../lib/adReport";
import { fmtDayFull, fmtRp } from "../lib/format";
import { Callout } from "./Callout";
import { Btn, Nested } from "./kit";

type Saved = { days: number; total: number };
type Overlap = { typed: Saved; other: Saved };

const SOURCES = [["tiktok", "TikTok"], ["shopee", "Shopee"], ["tokopedia", "Tokopedia"], ["other", "Other"]] as const;

export function AdReportImport({ clients, onSaved }: { clients: Array<{ id: number; name: string }>; onSaved: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState("tiktok");
  const [client, setClient] = useState("");
  const [read, setRead] = useState<{ name: string; days: AdDay[]; from?: string; to?: string; shopee?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "good" | "crit"; text: string } | null>(null);
  const [overlap, setOverlap] = useState<Overlap | null>(null);

  async function pick(file: File) {
    setMessage(null);
    setRead(null);
    setOverlap(null);
    try {
      if (/\.csv$/i.test(file.name)) {
        setSource("shopee");
        setRead({ name: file.name, shopee: true, ...parseShopeeCsv(await file.text()) });
        return;
      }
      const { default: readXlsxFile } = await import("read-excel-file/universal");
      const sheets = await readXlsxFile(file);
      const days = parseAdReport((sheets[0]?.data ?? []) as unknown[][]);
      if (!days.length) throw new Error("No dated rows in this file.");
      setRead({ name: file.name, days });
    } catch (e: any) {
      setMessage({ tone: "crit", text: e?.message ?? "This file cannot be read." });
    }
  }

  async function save(choice?: "replace" | "keep") {
    if (!read) return;
    setBusy(true);
    setMessage(null);
    try {
      const r = await api<{ days: number; total: number; replaced: number }>("/admin/spend/import", { body: { source: read.shopee ? "shopee" : source, client_id: client === "none" ? "" : client, rows: read.days, from: read.from, to: read.to, overlap: choice } });
      setMessage({ tone: "good", text: `Saved ${fmtRp(r.total)} over ${r.days} days.${r.replaced ? ` Typed entries replaced: ${r.replaced}.` : ""}` });
      setRead(null);
      setOverlap(null);
      onSaved();
    } catch (e: any) {
      if (e instanceof ApiError && e.code === "overlap") setOverlap(e.data as Overlap);
      else setMessage({ tone: "crit", text: e.message });
    } finally {
      setBusy(false);
    }
  }

  const total = read?.days.reduce((s, d) => s + d.amount, 0) ?? 0;
  // A period report (Shopee) has one row for the whole period.
  const first = read?.from ?? read?.days[0]?.date ?? "";
  const last = read?.to ?? read?.days.at(-1)?.date ?? "";
  const dayCount = read?.from ? Math.round((Date.parse(last) - Date.parse(first)) / 86_400_000) + 1 : read?.days.length;
  const clientName = client === "none" ? "Company-wide" : clients.find((c) => String(c.id) === client)?.name;
  const platform = SOURCES.find(([key]) => key === (read?.shopee ? "shopee" : source))?.[1];
  return (
    <Nested title="Import an ad report">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <NativeSelect value={source} onChange={(e) => { setSource(e.target.value); setOverlap(null); }} aria-label="Report source">
            {SOURCES.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </NativeSelect>
          <NativeSelect value={client} onChange={(e) => { setClient(e.target.value); setOverlap(null); }} aria-label="Report client">
            <option value="" disabled>Choose a client</option>
            <option value="none">Company-wide (no client)</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NativeSelect>
          <input ref={input} type="file" accept=".xlsx,.csv" className="hidden" aria-label="Ad report file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = ""; }} />
          <Btn tone="secondary" onClick={() => input.current?.click()}>Choose report file</Btn>
        </div>
        {read && (
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink2">
            <span className="min-w-0 break-words">
              {clientName ? <>For <b className="text-ink">{clientName}</b>, </> : <b className="text-ink">Choose a client first. </b>}
              {read.name}: <b className="tnum text-ink">{fmtRp(total)}</b>, {dayCount} days, {fmtDayFull(first)} to {fmtDayFull(last)}
            </span>
            {!overlap && <Btn tone="primary" loading={busy} disabled={!client} onClick={() => void save()}>Save</Btn>}
          </div>
        )}
        {read && overlap && (
          <Callout tone="warn" compact>
            <div className="space-y-2">
              <p>Nothing is saved yet.</p>
              {overlap.typed.days > 0 && <p>{overlap.typed.days} of these days already have a {platform} cost typed by hand ({fmtRp(overlap.typed.total)}). Keeping both counts it twice.</p>}
              {overlap.other.days > 0 && (
                <p>{overlap.other.days} of these days already have a {platform} cost saved {client === "none" ? "under a client" : "as Company-wide"} ({fmtRp(overlap.other.total)}). If it is the same cost, {client === "none" ? "choose that client instead" : "delete those entries below first"}.</p>
              )}
              <div className="flex flex-wrap gap-2">
                {overlap.typed.days > 0 && <Btn tone="primary" loading={busy} onClick={() => void save("replace")}>Replace the typed entries</Btn>}
                <Btn tone="secondary" disabled={busy} onClick={() => void save("keep")}>{overlap.typed.days > 0 ? "Keep both" : "Save anyway"}</Btn>
                <Btn tone="secondary" disabled={busy} onClick={() => setOverlap(null)}>Cancel</Btn>
              </div>
            </div>
          </Callout>
        )}
        {message && <Callout tone={message.tone} compact>{message.text}</Callout>}
        <p className="text-xs text-muted">TikTok: the campaign overview (.xlsx). Shopee: Data Keseluruhan Iklan (.csv), one month per file. Importing the same dates again replaces the earlier import. If a cost would be counted twice, you are asked before anything is saved.</p>
      </div>
    </Nested>
  );
}
