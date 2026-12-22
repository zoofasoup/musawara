// The pipeline board: one card per contact on the number picked in the switcher, columns are the stages. Drag a card to move it.
import { useT } from "../../../context/LangContext";
import { useEffect, useMemo, useState } from "react";
import { Search, Settings2 } from "@/lib/icons";
import { Input } from "@/components/ui/input";
import { Kanban } from "../../../components/Kanban";
import { Btn, Empty, Pill, useNotify } from "../../../components/kit";
import { fmtRp } from "../../../lib/format";
import { GatewayError, fmtPhone, TagChip, useDebounced, useGateway } from "../data/shared";
import { PageHeader } from "../../../components/PageHeader";
import { CardSkeleton } from "../../../components/ui";
import { AddContactsSheet, type ContactLite } from "./AddContactsSheet";
import { CustomizeSheet } from "./CustomizeSheet";
import { LeadSheet } from "./LeadSheet";
import { Funnel } from "./Funnel";
import { Segmented } from "../../../components/Segmented";
import { useAuth } from "../../../context/AuthContext";
import { STAGE_BAR, useFieldValues, usePipeline, type Lead } from "./api";

const todayYmd = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const daysIn = (sql: string) => Math.max(0, Math.floor((Date.now() - Date.parse(sql.replace(" ", "T") + "Z")) / 86_400_000));
/** Cards a column shows at first, and how many "Show more" adds: a few thousand draggable cards at once make dragging lag. */
const PAGE = 60;
const compactRp = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1).replace(/\.0$/, "")} M` : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")} jt` : fmtRp(n));

export function CrmPipeline() {
  const t = useT();
  const { notify, node } = useNotify();
  const board = usePipeline();
  const vals = useFieldValues(board.account);
  const gw = useGateway<Array<{ phone: string; name: string; tags: string[] }>>("/contacts?lite=1");
  const { user } = useAuth();
  const [view, setView] = useState<"board" | "funnel">("board");
  const [mine, setMine] = useState(false);
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim().toLowerCase());
  const [openPhone, setOpenPhone] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [customizing, setCustomizing] = useState(false);

  const contacts: ContactLite[] = useMemo(() => (gw.data ?? []).map((c) => ({ phone: c.phone, name: c.name ?? "", tags: c.tags ?? [] })), [gw.data]);
  const byPhone = useMemo(() => new Map(contacts.map((c) => [c.phone, c])), [contacts]);
  const data = board.data;
  const reload = () => { board.reload(); vals.reload(); };
  // New chats of this number (saved by the gateway as "inbox" contacts) join the first stage by themselves.
  useEffect(() => {
    if (!board.account) return;
    board.call<{ added: number }>("POST", "/sync-inbox").then((r) => { if (r.added > 0) reload(); }).catch(() => {});
  }, [board.account]); // eslint-disable-line react-hooks/exhaustive-deps

  const leads = useMemo(() => (data?.leads ?? []).filter((l) => {
    if (mine && l.owner_user_id !== user?.id) return false;
    if (!dq) return true;
    const c = byPhone.get(l.phone);
    return l.phone.includes(dq) || (c?.name ?? "").toLowerCase().includes(dq) || (c?.tags ?? []).some((t) => t.includes(dq));
  }), [data, dq, byPhone, mine, user?.id]);

  const [shown, setShown] = useState<Record<number, number>>({});
  const filtering = mine || !!dq;
  const matchByStage = useMemo(() => {
    const m = new Map<number, Lead[]>();
    for (const l of leads) { const a = m.get(l.stage_id); if (a) a.push(l); else m.set(l.stage_id, [l]); }
    return m;
  }, [leads]);
  const shownCards = useMemo(() => [...matchByStage].flatMap(([id, arr]) => arr.slice(0, shown[id] ?? PAGE)), [matchByStage, shown]);

  const stageById = useMemo(() => new Map((data?.stages ?? []).map((s) => [s.id, s])), [data]);
  // Totals come from the server: the board itself holds only the newest cards of each stage.
  const stageTotal = (id: number) => data?.totals.by_stage[id] ?? { count: 0, value_idr: 0 };
  const valueOfKind = (kind: string) => (data?.stages ?? []).reduce((n, s) => n + (s.kind === kind ? stageTotal(s.id).value_idr : 0), 0);
  const openValue = valueOfKind("open");
  const wonValue = valueOfKind("won");

  if (!board.account) return <Empty icon="users" title="Pick a WhatsApp number" hint="The pipeline belongs to one number. Choose it in the switcher above." />;
  // Cards wait for the contact names, so they never show as bare numbers first (if the gateway is down they show with numbers).
  if ((board.loading && !data) || (gw.loading && !gw.data)) return <><h1 className="sr-only">{t("Pipeline")}</h1><CardSkeleton lines={4} /></>;
  if (board.error || !data) return <><h1 className="sr-only">{t("Pipeline")}</h1><GatewayError error={board.error} onRetry={board.reload} /></>;

  const picked = openPhone ? data.leads.find((l) => l.phone === openPhone) : null;
  const colSum = (id: number) => stageTotal(id).value_idr;

  return (
    <div className="space-y-3">
      {node}
      <PageHeader
        title="Pipeline"
        subtitle={`${data.totals.count} ${t("cards")} · ${t("open")} ${fmtRp(openValue)} · ${t("won")} ${fmtRp(wonValue)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input aria-label={t("Search the board")} placeholder={t("Search")} className="h-11 w-44 pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Segmented label="View" value={view} onChange={setView} options={[{ value: "board", label: "Board" }, { value: "funnel", label: "Funnel" }]} />
            {view === "board" && <Btn tone={mine ? "primary" : "secondary"} className="h-11" aria-pressed={mine} onClick={() => setMine(!mine)}>My cards</Btn>}
            <Btn tone="secondary" icon="plus" className="h-11" onClick={() => setAdding(true)}>Add contacts</Btn>
            <Btn tone="ghost" className="h-11" onClick={() => setCustomizing(true)}><Settings2 className="h-4 w-4" />{t("Customize")}</Btn>
          </div>
        }
      />
      {data.totals.count === 0 && <Empty icon="users" title="No cards yet" hint="Add contacts to start tracking them from first message to deal." action={<Btn tone="primary" icon="plus" onClick={() => setAdding(true)}>Add contacts</Btn>} />}
      {view === "funnel" && <Funnel call={board.call} version={data.leads.length + ":" + data.leads.map((l) => l.stage_id).join(",")} />}
      {view === "board" && data.totals.count > 0 && (
        <Kanban<Lead>
          columns={data.stages.map((s) => ({ id: String(s.id), total: filtering ? matchByStage.get(s.id)?.length ?? 0 : stageTotal(s.id).count, onMore: (matchByStage.get(s.id)?.length ?? 0) > (shown[s.id] ?? PAGE) ? () => setShown((p) => ({ ...p, [s.id]: (p[s.id] ?? PAGE) + PAGE })) : undefined, label: colSum(s.id) ? `${s.name} · ${compactRp(colSum(s.id))}` : s.name, color: STAGE_BAR[s.color], empty: t("Drop a card here") }))}
          items={shownCards}
          // one row that scrolls sideways, however many stages there are
          className="lg:grid-cols-none! lg:grid-flow-col lg:auto-cols-[minmax(16rem,1fr)] lg:overflow-x-auto lg:pb-2"
          getId={(l) => l.phone}
          getColumn={(l) => String(l.stage_id)}
          onMove={async (l, to) => { await board.call("PUT", `/leads/${l.phone}`, { stage_id: Number(to) }); reload(); }}
          renderCard={(l) => {
            const c = byPhone.get(l.phone);
            const late = l.expected_close && l.expected_close < todayYmd() && stageById.get(l.stage_id)?.kind === "open";
            return (
              <button type="button" onClick={() => setOpenPhone(l.phone)} className="block w-full rounded-2xl bg-surface p-3 text-left shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-panel)]">
                <span className="block truncate text-sm font-medium text-ink">{c?.name || fmtPhone(l.phone)}</span>
                {c?.name && <span className="block truncate text-xs text-muted">{fmtPhone(l.phone)}</span>}
                {l.value_idr != null && <span className="mt-1 block text-sm font-semibold text-ink">{fmtRp(l.value_idr)}</span>}
                <span className="mt-1 flex flex-wrap items-center gap-1">
                  {(c?.tags ?? []).slice(0, 2).map((tag) => <TagChip key={tag}>{tag}</TagChip>)}
                  <span className="text-xs text-muted">{daysIn(l.stage_changed_at)} {t("d in stage")}</span>
                  {l.owner_user_id != null && <span className="text-xs text-ink2" title={t("Owner")}>· {data.owners.find((o) => o.id === l.owner_user_id)?.name.split(" ")[0] ?? "?"}</span>}
                  {late && <Pill tone="crit" size="sm" dot={false}>Overdue</Pill>}
                </span>
              </button>
            );
          }}
        />
      )}
      {adding && <AddContactsSheet contacts={contacts} onBoard={new Set(data.leads.map((l) => l.phone))} stages={data.stages} call={board.call} notify={notify} onClose={() => setAdding(false)} onChanged={() => { setAdding(false); reload(); }} />}
      {customizing && <CustomizeSheet stages={data.stages} leads={data.leads} fields={data.fields} call={board.call} notify={notify} onClose={() => setCustomizing(false)} onChanged={reload} />}
      {picked && (
        <LeadSheet key={picked.phone} lead={picked} name={byPhone.get(picked.phone)?.name || fmtPhone(picked.phone)} tags={byPhone.get(picked.phone)?.tags ?? []}
          stages={data.stages} owners={data.owners} fields={data.fields} values={vals.data?.values[picked.phone] ?? {}} call={board.call} notify={notify}
          onClose={() => setOpenPhone(null)} onChanged={() => { setOpenPhone(null); reload(); }} />
      )}
    </div>
  );
}
