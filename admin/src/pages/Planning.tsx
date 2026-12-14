// SMM planning: content calendar (month/week, Asia/Jakarta) and idea kanban, per client or all clients.
// Team only. Ideas are planning cards, not Publish posts: nothing here schedules or publishes.

import { NativeSelect } from "@/components/ui/native-select";
import { Callout } from "../components/Callout";
import { Segmented } from "../components/Segmented";
import { Input } from "@/components/ui/input";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CardPeek } from "./planning/CardPeek";
import { api, useApi } from "../lib/api";
import { todayJakarta } from "../lib/dates";
import { CardSkeleton, ErrorState } from "../components/ui";
import { Btn, Empty, Pill, Sheet, useNotify, type Tone } from "../components/kit";
import { Icon } from "../components/icons";
import { ClientFilter } from "../components/ClientFilter";
import { TONE } from "../lib/tone";
import { PageHeader } from "../components/PageHeader";
import { Kanban } from "../components/Kanban";
import { Avatar } from "../components/Avatar";
import { useClientScope } from "../context/ClientScope";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { addDaysYmd, groupStartStep, monthGrid, POST_STATUS, PROGRESS, PROGRESS_GROUPS, progressGroup, weekStart, type ProgressGroup, type Stage } from "../../worker/lib/planning";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { T, useT } from "../context/LangContext";

type Card = {
  id: number; client_id: number; client_name: string; title: string; brief: string; kind: string; stage: Stage;
  planned_date: string | null; owner_user_id: number | null; owner_name: string | null;
  source_notion_id: string | null; project_id: number | null; project_title: string | null; progress: string; pillar: string; campaign: string; platforms: string; reference_url: string; final_url: string; posted_date: string | null;
  post_id: number | null; post_status: string | null; post_scheduled_at: string | null;
};
type CalPost = { id: number; client_id: number; client_name: string; status: string; kind: string; caption: string; scheduled_at: string; day: string; platforms: string[]; card_id: number | null; last_error: string | null };
type Calendar = { posts: CalPost[]; cards: Card[]; counts: Record<string, number> };
type Board = { cards: Card[]; owners: { id: number; name: string }[] };
type ClientRow = { id: number; name: string };
type Picked = { type: "day"; day: string } | { type: "post"; post: CalPost } | null;

const KINDS = ["feed", "carousel", "reel", "story"];
const KIND_NAME: Record<string, string> = { feed: "Photo", carousel: "Carousel", reel: "Reel", story: "Story" };
/** Pastel fill and edge per content type, so the calendar and board read at a glance. */
const KIND_TINT: Record<string, string> = {
  feed: "border-kind-feed-edge bg-kind-feed",
  carousel: "border-kind-carousel-edge bg-kind-carousel",
  reel: "border-kind-reel-edge bg-kind-reel",
  story: "border-kind-story-edge bg-kind-story",
};
const KIND_SWATCH: Record<string, string> = { feed: "bg-kind-feed-edge", carousel: "bg-kind-carousel-edge", reel: "bg-kind-reel-edge", story: "bg-kind-story-edge" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const fmtTime = (utc: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(utc.replace(" ", "T") + "Z"));
const fmtDayLong = (ymd: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(ymd + "T00:00:00Z"));
const monthStart = (ymd: string) => ymd.slice(0, 8) + "01";
const addMonths = (ymd: string, n: number) => {
  const d = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1 + n, 1));
  return d.toISOString().slice(0, 10);
};

export function Planning() {
  const { notify, node } = useNotify();
  const { clients: scopeClients, clientId: scopeId } = useClientScope();
  const [tab, setTab] = useState<"calendar" | "board">("calendar");
  const [view, setView] = useState<"month" | "week">("month");
  const [cursor, setCursor] = useState(todayJakarta());
  const clientId: number | "" = scopeId ?? "";
  const [sheet, setSheet] = useState<Picked>(null);
  // A card opens as a peek and lives in the address, so Back closes it and a reload keeps it.
  const [params, setParams] = useSearchParams();
  const cardId = Number(params.get("card")) || null;
  const openCard = (id: number | null) => setParams((p) => {
    if (id) p.set("card", String(id));
    else p.delete("card");
    return p;
  });
  const setPicked = (p: Picked | { type: "card"; id: number }) => {
    if (p?.type === "card") {
      setSheet(null);
      openCard(p.id);
    } else setSheet(p);
  };

  const q = clientId === "" ? "" : `client_id=${clientId}`;
  const [from, to] = useMemo(() => {
    if (view === "week") {
      const s = weekStart(cursor);
      return [s, addDaysYmd(s, 6)];
    }
    const g = monthGrid(cursor);
    return [g[0][0], g.at(-1)!.at(-1)!];
  }, [view, cursor]);

  const cal = useApi<Calendar>(tab === "calendar" ? `/admin/plan/calendar?from=${from}&to=${to}${q ? "&" + q : ""}` : null);
  const board = useApi<Board>(`/admin/plan/board${q ? "?" + q : ""}`);
  const reload = () => {
    cal.reload();
    board.reload();
  };

  const step = (n: number) => setCursor(view === "week" ? addDaysYmd(cursor, 7 * n) : addMonths(cursor, n));
  const title = view === "month" ? `${MONTHS[+cursor.slice(5, 7) - 1]} ${cursor.slice(0, 4)}` : `${fmtDayLong(from)} to ${fmtDayLong(to)}`;
  const cards = board.data?.cards ?? [];
  const selectedClient = clientId === "" ? null : clientId;

  return (
    <div className="max-w-7xl">
      {node}
      <PageHeader title="Content" subtitle="Content calendar and idea board. Times are Asia/Jakarta (WIB)." actions={<><ClientFilter /><WorkflowNotifications notify={notify} /><NotionMenu onDone={reload} notify={notify} /></>} />

      <Tabs value={tab} onValueChange={(v) => setTab(v as "calendar" | "board")} className="mt-4">
        <TabsList>
          <TabsTrigger value="calendar" className="flex-none px-4">Calendar</TabsTrigger>
          <TabsTrigger value="board" className="flex-none px-4">Board</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "calendar" ? (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <Btn onClick={() => step(-1)} aria-label="Previous">‹</Btn>
            <Btn onClick={() => setCursor(todayJakarta())}>Today</Btn>
            <Btn onClick={() => step(1)} aria-label="Next">›</Btn>
            <h2 className="ml-1 text-base font-semibold text-ink">{title}</h2>
            <span className="ml-auto"><Segmented label="Calendar view" value={view} onChange={setView} options={[{ value: "month", label: "Month" }, { value: "week", label: "Week" }]} /></span>
          </div>
          <Legend />
          {cal.loading && !cal.data ? <div className="mt-4"><CardSkeleton lines={6} /></div>
            : cal.error ? <div className="mt-4"><ErrorState message={cal.error} onRetry={cal.reload} /></div>
            : <CalendarGrid view={view} cursor={cursor} data={cal.data!} onPick={setPicked} showClient={selectedClient == null} />}
          {cal.data && !cal.data.posts.length && !cal.data.cards.length && !cal.loading && (
            <p className="mt-3 text-center text-xs text-muted">Nothing planned in this period. Tap a day to add an idea.</p>
          )}
        </div>
      ) : (
        <div className="mt-4">
          {board.loading && !board.data ? <CardSkeleton lines={6} />
            : board.error ? <ErrorState message={board.error} onRetry={board.reload} />
            : <KanbanBoard cards={cards} onChanged={reload} onOpen={(id) => setPicked({ type: "card", id })} notify={notify} onAdd={() => setPicked({ type: "day", day: "" })} />}
        </div>
      )}

      {sheet?.type === "day" && (
        <DaySheet day={sheet.day} clients={scopeClients} clientId={selectedClient} owners={board.data?.owners ?? []}
          items={sheet.day ? { posts: cal.data?.posts.filter((p) => p.day === sheet.day) ?? [], cards: cal.data?.cards.filter((c) => c.planned_date === sheet.day) ?? [] } : null}
          onPick={setPicked} onClose={() => setPicked(null)} onSaved={() => { setPicked(null); reload(); notify("Idea added"); }} notify={notify} />
      )}
      {sheet?.type === "post" && <PostSheet post={sheet.post} onClose={() => setPicked(null)} onChanged={() => { setPicked(null); reload(); }} notify={notify} />}
      {cardId && <CardPeek key={cardId} id={cardId} onClose={() => openCard(null)} onChanged={reload} notify={notify} />}
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink2">
      {Object.values(POST_STATUS).map((s) => <span key={s.label} className="inline-flex items-center gap-1.5"><i className={`h-2 w-2 rounded-full ${TONE[s.tone].dot}`} />{s.label}</span>)}
      <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full border border-dashed border-ink2" />Idea (no post yet)</span>
      <span className="inline-flex items-center gap-3 border-l border-border pl-4">
        {Object.keys(KIND_NAME).map((k) => <span key={k} className="inline-flex items-center gap-1.5"><i className={`h-2.5 w-2.5 rounded-sm ${KIND_SWATCH[k]}`} />{KIND_NAME[k]}</span>)}
      </span>
    </div>
  );
}

function CalendarGrid({ view, cursor, data, onPick, showClient }: { view: "month" | "week"; cursor: string; data: Calendar; onPick: (p: Picked | { type: "card"; id: number }) => void; showClient: boolean }) {
  const today = todayJakarta();
  const weeks = view === "month" ? monthGrid(cursor) : [Array.from({ length: 7 }, (_, i) => addDaysYmd(weekStart(cursor), i))];
  const byDay = (d: string) => ({ posts: data.posts.filter((p) => p.day === d), cards: data.cards.filter((c) => c.planned_date === d) });
  const max = view === "week" ? 20 : 3;
  return (
    <div className="mt-4 overflow-hidden rounded-2xl bg-surface shadow-[var(--shadow-soft)]">
      <div className="grid grid-cols-7 border-b border-border bg-surface2 text-center text-[11px] font-medium uppercase tracking-wide text-muted">
        {DOW.map((d) => <div key={d} className="py-1.5">{d}</div>)}
      </div>
      {weeks.map((w) => (
        <div key={w[0]} className="grid grid-cols-7 border-b border-border last:border-b-0">
          {w.map((d) => {
            const { posts, cards } = byDay(d);
            const total = posts.length + cards.length;
            const outside = view === "month" && d.slice(0, 7) !== cursor.slice(0, 7);
            return (
              <div key={d} className={`min-h-[4.5rem] border-r border-border p-1 last:border-r-0 sm:min-h-28 ${view === "week" ? "sm:min-h-64" : ""} ${outside ? "bg-surface2/50" : ""}`}>
                <button type="button" onClick={() => onPick({ type: "day", day: d })} aria-label={`${fmtDayLong(d)}, ${total} items. Add idea`}
                  className={`flex min-h-8 w-full items-center justify-between rounded px-1 text-xs hover:bg-surface3 ${d === today ? "font-bold text-musawara-ink" : outside ? "text-muted" : "text-ink2"}`}>
                  <span className={d === today ? "rounded-full bg-[var(--accent)] px-1.5 text-white" : ""}>{+d.slice(8)}</span>
                  <Icon name="plus" className="h-3 w-3 opacity-40" />
                </button>
                {/* phones: dots only, tap the day for the list */}
                <div className="flex flex-wrap gap-1 px-1 sm:hidden">
                  {posts.slice(0, 6).map((p) => <i key={"p" + p.id} className={`h-2.5 w-2.5 rounded-full ${KIND_SWATCH[p.kind] ?? "bg-muted"}`} />)}
                  {cards.slice(0, 6).map((c) => <i key={"c" + c.id} className={`h-2.5 w-2.5 rounded-full border border-dashed border-ink2 ${KIND_SWATCH[c.kind] ?? ""}`} />)}
                </div>
                <div className="hidden space-y-1 sm:block">
                  {posts.slice(0, max).map((p) => {
                    const s = POST_STATUS[p.status] ?? POST_STATUS.draft;
                    return (
                      <button key={"p" + p.id} type="button" onClick={() => onPick({ type: "post", post: p })}
                        className={`flex w-full items-center gap-1.5 rounded-xl border px-1.5 py-1 text-left text-[11px] leading-tight hover:brightness-95 ${KIND_TINT[p.kind] ?? "border-border bg-bg"}`}>
                        <i className={`h-2 w-2 shrink-0 rounded-full ${TONE[s.tone].dot}`} aria-label={s.label} />
                        <span className="shrink-0 tabular-nums text-muted">{fmtTime(p.scheduled_at)}</span>
                        <span className="truncate text-ink">{showClient ? `${p.client_name}: ` : ""}{p.caption || KIND_NAME[p.kind]}</span>
                      </button>
                    );
                  })}
                  {cards.slice(0, Math.max(0, max - posts.length)).map((c) => (
                    <button key={"c" + c.id} type="button" onClick={() => onPick({ type: "card", id: c.id })}
                      className={`flex w-full items-center gap-1.5 rounded-xl border border-dashed px-1.5 py-1 text-left text-[11px] leading-tight text-ink2 hover:brightness-95 ${KIND_TINT[c.kind] ?? "border-border2"}`}>
                      <span className="truncate">{showClient ? `${c.client_name}: ` : ""}{c.title}</span>
                    </button>
                  ))}
                  {total > max && <button type="button" onClick={() => onPick({ type: "day", day: d })} className="px-1 text-[11px] text-muted hover:text-ink">+{total - max} more</button>}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function ItemRow({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="flex min-h-11 w-full items-center gap-2 rounded-2xl bg-surface shadow-[var(--shadow-soft)] px-3 py-2 text-left text-sm hover:bg-surface2">{children}</button>;
}

function DaySheet({ day, clients, clientId, owners, items, onPick, onClose, onSaved, notify }: {
  day: string; clients: ClientRow[]; clientId: number | null; owners: { id: number; name: string }[];
  items: { posts: CalPost[]; cards: Card[] } | null; onPick: (p: Picked | { type: "card"; id: number }) => void; onClose: () => void; onSaved: () => void; notify: (t: string, k?: "ok" | "err") => void;
}) {
  const [form, setForm] = useState({ title: "", kind: "feed", client: clientId ?? ("" as number | ""), date: day, owner: "" as number | "" });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api("/admin/plan/cards", { body: { client_id: form.client, title: form.title, kind: form.kind, planned_date: form.date || null, owner_user_id: form.owner || null } });
      onSaved();
    } catch (e: any) {
      notify(e.message, "err");
      setBusy(false);
    }
  };
  return (
    <Sheet title="New idea" onClose={onClose}>
      <h2 className="text-lg font-semibold text-ink">{day ? fmtDayLong(day) : "New idea"}</h2>
      {items && (items.posts.length > 0 || items.cards.length > 0) && (
        <div className="mt-3 space-y-1.5">
          {items.posts.map((p) => (
            <ItemRow key={"p" + p.id} onClick={() => onPick({ type: "post", post: p })}>
              <i className={`h-2.5 w-2.5 rounded-full ${TONE[POST_STATUS[p.status].tone].dot}`} />
              <span className="tabular-nums text-muted">{fmtTime(p.scheduled_at)}</span><span className="truncate">{p.client_name}: {p.caption || KIND_NAME[p.kind]}</span>
            </ItemRow>
          ))}
          {items.cards.map((c) => <ItemRow key={"c" + c.id} onClick={() => onPick({ type: "card", id: c.id })}><span className="truncate">{c.client_name}: {c.title}</span><Pill>{c.progress}</Pill></ItemRow>)}
        </div>
      )}
      <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <p className="text-xs font-medium uppercase tracking-wide text-muted">New idea</p>
        <Input className="w-full" placeholder="Idea title" value={form.title} maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value })} aria-label="Title" />
        <div className="grid grid-cols-2 gap-2">
          <NativeSelect value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value ? Number(e.target.value) : "" })} aria-label="Client">
            <option value="">Client…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NativeSelect>
          <NativeSelect value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} aria-label="Type">
            {KINDS.map((k) => <option key={k} value={k}>{KIND_NAME[k]}</option>)}
          </NativeSelect>
          <Input className="w-auto" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} aria-label="Planned date" />
          <NativeSelect value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value ? Number(e.target.value) : "" })} aria-label="Owner">
            <option value="">No owner</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </NativeSelect>
        </div>
        <Btn tone="primary" type="submit" loading={busy} disabled={!form.title.trim() || form.client === ""} className="w-full min-h-11">Add idea</Btn>
        <p className="text-xs text-muted">An idea is a planning card only. It does not create or schedule a post.</p>
      </form>
    </Sheet>
  );
}

function PostSheet({ post, onClose, onChanged, notify }: { post: CalPost; onClose: () => void; onChanged: () => void; notify: (t: string, k?: "ok" | "err") => void }) {
  const s = POST_STATUS[post.status] ?? POST_STATUS.draft;
  const [busy, setBusy] = useState(false);
  const addToBoard = async () => {
    setBusy(true);
    try {
      await api("/admin/plan/cards", { body: { client_id: post.client_id, title: (post.caption || KIND_NAME[post.kind]).slice(0, 80), kind: post.kind, post_id: post.id, planned_date: post.day } });
      notify("Added to the board");
      onChanged();
    } catch (e: any) {
      notify(e.message, "err");
      setBusy(false);
    }
  };
  return (
    <Sheet title="Post" onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2"><Pill tone={s.tone}>{s.label}</Pill><Pill>{KIND_NAME[post.kind]}</Pill>{post.platforms.map((p) => <Pill key={p}>{p === "instagram" ? "Instagram" : "Facebook"}</Pill>)}</div>
      <h2 className="mt-3 text-lg font-semibold text-ink">{post.client_name}</h2>
      <p className="text-sm text-ink2">{fmtDayLong(post.day)}, {fmtTime(post.scheduled_at)} WIB</p>
      <p className="mt-3 whitespace-pre-wrap text-sm text-ink">{post.caption || "No caption yet."}</p>
      {post.last_error && <Callout tone="crit" compact className="mt-3">{post.last_error}</Callout>}
      <p className="mt-4 text-xs text-muted">Edit, reschedule or retry this post in Publish. This page never changes a post.</p>
      {post.card_id == null && <Btn className="mt-3 min-h-11" onClick={addToBoard} loading={busy}>Add to board</Btn>}
    </Sheet>
  );
}

function KanbanBoard({ cards, onChanged, onOpen, notify, onAdd }: { cards: Card[]; onChanged: () => void; onOpen: (id: number) => void; notify: (t: string, k?: "ok" | "err") => void; onAdd: () => void }) {
  const t = useT();
  const move = async (card: Card, progress: string) => {
    try {
      await api(`/admin/plan/cards/${card.id}`, { method: "PATCH", body: { progress } });
      onChanged();
    } catch (e: any) {
      notify(e.message, "err");
      throw e; // tells the board to put the card back
    }
  };
  if (!cards.length) return <Empty icon="board" title="No ideas yet" hint="Add a content idea or project to start planning." action={<Btn tone="primary" className="min-h-11" onClick={onAdd}>Add idea</Btn>} />;
  return (
    <>
      <div className="mb-3 flex justify-end"><Btn tone="primary" className="min-h-11" onClick={onAdd} icon="plus">Add idea</Btn></div>
      <Kanban
        columns={PROGRESS_GROUPS.map((g) => ({
          id: g.id, label: t(g.label), droppable: true, empty: t("Empty"),
          onAdd: g.id === "idea" ? onAdd : undefined,
        }))}
        items={cards}
        getId={(c) => c.id}
        getColumn={(c) => progressGroup(c.progress)}
        canDrag={() => true}
        onMove={(c, to) => move(c, groupStartStep(to as ProgressGroup))}
        renderCard={(c) => {
          const idx = (PROGRESS as readonly string[]).indexOf(c.progress);
          const ps = c.post_status ? POST_STATUS[c.post_status] : null;
          return (
            <article className="rounded-2xl bg-surface shadow-[var(--shadow-soft)]">
              <button type="button" onClick={() => onOpen(c.id)} className="block w-full text-left">
                <span className="block border-b border-border px-3 py-1.5 text-[11px] text-muted">Client: <span className="text-ink2">{c.client_name}</span></span>
                <span className="block px-3 pt-2 text-sm font-medium text-ink">{c.title}</span>
                {c.project_title && <span className="mx-3 mt-1 inline-block max-w-[90%] truncate rounded-lg bg-surface3 px-2 py-0.5 text-[11px] font-medium text-ink2">{c.project_title}</span>}
                <span className="flex flex-wrap items-center gap-1.5 px-3 pb-2.5 pt-1.5">
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] text-ink ${KIND_TINT[c.kind] ?? ""}`}>{KIND_NAME[c.kind]}</span>
                  <Pill tone="accent">{c.progress}</Pill>
                  {c.owner_name && <span className="inline-flex items-center gap-1 text-[11px] text-ink2"><Avatar name={c.owner_name} size={18} />{c.owner_name}</span>}
                  {c.planned_date && <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-muted"><Icon name="clock" className="h-3 w-3" />{c.planned_date.slice(5)}</span>}
                </span>
                {ps && <span className="block px-3 pb-2.5"><Pill tone={ps.tone}>Post: {ps.label}</Pill></span>}
              </button>
              {idx >= 0 && (
                <div className="flex gap-1.5 border-t border-border p-2">
                  {/* columns are narrow now (5 per board): the step names truncate instead of spilling out of the card */}
                  {idx > 0 && <Btn className="min-h-11 min-w-0 flex-1 px-2 text-xs" onClick={() => move(c, PROGRESS[idx - 1]).catch(() => {})} aria-label={`Move ${c.title} back`} title={PROGRESS[idx - 1]}><span className="truncate">‹ {PROGRESS[idx - 1]}</span></Btn>}
                  {idx < PROGRESS.length - 1 && <Btn className="min-h-11 min-w-0 flex-1 px-2 text-xs" onClick={() => move(c, PROGRESS[idx + 1]).catch(() => {})} aria-label={`Move ${c.title} forward`} title={PROGRESS[idx + 1]}><span className="truncate">{PROGRESS[idx + 1]} ›</span></Btn>}
                </div>
              )}
            </article>
          );
        }}
      />
    </>
  );
}

type WorkflowNotification = { id: number; title: string; client_name: string; message: string; created_at: string; read_at: string | null };
function WorkflowNotifications({ notify }: { notify: (message: string, kind?: "ok" | "err") => void }) {
  const d = useApi<{ notifications: WorkflowNotification[] }>("/admin/plan/notifications");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") d.reload(); }, 30000);
    return () => window.clearInterval(timer);
  }, [d.reload]);
  const unread = d.data?.notifications.filter((n) => !n.read_at).length ?? 0;
  async function markRead(id: number) {
    try { await api(`/admin/plan/notifications/${id}/read`, { body: {} }); d.reload(); }
    catch (e: any) { notify(e.message || "Could not update notification", "err"); }
  }
  return <>
    <Btn onClick={() => { setOpen(true); d.reload(); }} aria-label={`Content notifications${unread ? `, ${unread} unread` : ""}`}>Notifications{unread ? ` (${unread})` : ""}</Btn>
    {open && <Sheet title="Content notifications" onClose={() => setOpen(false)}>
      {d.loading && !d.data ? <CardSkeleton lines={3} /> : d.error ? <ErrorState message={d.error} onRetry={d.reload} /> : !d.data?.notifications.length ? <Empty title="No notifications yet" /> :
        <ul className="space-y-3">{d.data.notifications.map((n) => <li key={n.id} className="rounded-2xl bg-surface2 p-4">
          <p className="text-xs text-muted">{n.client_name} · {n.created_at} UTC</p><p className="mt-1 text-sm font-medium">{n.title}</p><p className="mt-1 text-sm text-ink2">{n.message}</p>
          {!n.read_at && <Btn className="mt-2" onClick={() => markRead(n.id)}>Mark as read</Btn>}
        </li>)}</ul>}
    </Sheet>}
  </>;
}

type NotionStatus = { configured: boolean; last_run: string | null; last_error: string | null };
type ImportReviewItem = { source_id: string; title: string; progress: string };

/**
 * The Notion actions in one ⋯ menu: sync now (it also runs hourly by itself) and the imports that
 * came without a client. A dot on the button says something there needs a look.
 */
function NotionMenu({ onDone, notify }: { onDone: () => void; notify: (m: string, k?: "ok" | "err") => void }) {
  const t = useT();
  const status = useApi<NotionStatus>("/notion/status");
  const imports = useApi<{ items: ImportReviewItem[] }>("/admin/plan/imports/review");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const s = status.data;
  const waiting = imports.data?.items ?? [];
  if (!s && !waiting.length) return null;
  const run = async () => {
    setBusy(true);
    try {
      const r = await api<{ pulled_new: number; pulled_updated: number; pushed_new: number; pushed_updated: number }>("/notion/sync", { method: "POST", body: {} });
      notify(`Notion synced: ${r.pushed_new + r.pushed_updated} sent, ${r.pulled_new + r.pulled_updated} received.`);
      onDone();
      imports.reload();
    } catch (e: any) {
      notify(e.message || "Notion sync failed", "err");
    } finally {
      setBusy(false);
      status.reload();
    }
  };
  const flag = !!s?.last_error || waiting.length > 0;
  return <>
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={t("More actions")} className="press relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-surface px-3 text-base font-semibold text-ink hover:bg-surface2 sm:min-h-10 sm:min-w-10">
        {busy ? <Icon name="refresh" className="h-4 w-4 animate-spin" /> : "⋯"}
        {flag && <i className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${s?.last_error ? TONE.crit.dot : TONE.warn.dot}`} />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-60">
        <DropdownMenuLabel>Notion</DropdownMenuLabel>
        {s?.configured
          ? <DropdownMenuItem disabled={busy} onClick={() => void run()}><Icon name="refresh" className="h-4 w-4" />{t(busy ? "Syncing…" : "Sync Notion now")}</DropdownMenuItem>
          : <DropdownMenuItem disabled>{t("Notion not connected")}</DropdownMenuItem>}
        {s?.last_error && <DropdownMenuItem disabled className="whitespace-normal text-crit">{s.last_error}</DropdownMenuItem>}
        {waiting.length > 0 && <DropdownMenuItem onClick={() => setOpen(true)}>{t("Imports without a client")}<span className="ml-auto tabular-nums text-muted">{waiting.length}</span></DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
    {open && <Sheet title="Imports without a client" onClose={() => setOpen(false)}>
      <p className="text-sm text-ink2"><T>These items had no client in Notion. Review the source before assigning them to a client.</T></p>
      <ul className="mt-4 space-y-2">{waiting.map((item) => <li key={item.source_id} className="rounded-2xl bg-surface2 p-3">
        <p className="text-sm font-medium">{item.title}</p><p className="mt-1 text-xs text-muted">{item.progress || t("No status")}</p>
        {/^[0-9a-f]{32}$/i.test(item.source_id) && <a className="mt-1 inline-flex min-h-11 items-center text-sm text-musawara-ink underline" href={`https://www.notion.so/${item.source_id}`} target="_blank" rel="noopener noreferrer">{t("Open in Notion")} ↗</a>}
      </li>)}</ul>
    </Sheet>}
  </>;
}
