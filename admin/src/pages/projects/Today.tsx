// My tasks: everything waiting on this person, in one list (audit 2026-12-12, PR 9; owner decision #8: the content follows the role).
// "Waiting on you" first (approvals the client sent back, open ad alerts), then by date: late, today, the next seven days, mixing
// content cards and team tasks (content roles, /plan/today) with CRM follow-ups (CRM roles, /my-work). A role sees only the parts
// it can act on; Owners see all of them and can widen to everyone's.
import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Segmented } from "../../components/Segmented";
import { PageHeader } from "../../components/PageHeader";
import { CardSkeleton, ErrorState, SectionTitle } from "../../components/ui";
import { Btn, Empty, Pill, RowList, useNotify } from "../../components/kit";
import { Callout } from "../../components/Callout";
import { useAuth } from "../../context/AuthContext";
import { useT } from "../../context/LangContext";
import { api, useApi } from "../../lib/api";
import { useCan } from "../../lib/can";
import { setAccountId } from "../crm/crmApi";
import { ProjectChip, shortDay, type Item } from "./shared";
import { ItemRow } from "./ItemRow";
import { TasksNav } from "../../components/TasksNav";

type TodayItem = Item & { project_title: string | null; client_name: string };
type Revision = { id: number; client_id: number; client_name: string; title: string; version: number; updated_at: string; created_by_name: string | null };
type FollowUp = { id: number; wa_account_id: number; phone: string; title: string; due_date: string; assignee_name: string | null; overdue: boolean };
type AlertCount = { client_id: number; client_name: string; open: number };
type Mention = { id: number; title: string; client_name: string | null; by_name: string | null; project_id: number | null; task_id: number | null };
type MyWork = { today: string; mentions?: Mention[]; revisions?: Revision[]; followups?: FollowUp[]; followups_error?: boolean; alerts?: AlertCount[] };

// A dated row of either kind, so cards, tasks and follow-ups sort into the same Late / Today / This week groups.
type Dated = { key: string; date: string; overdue: boolean; row: ReactNode };

// The steps a person moves content through; Scheduled and Posted belong to Publish, so the button stops before them.
const STEPS = ["Ideation", "Copy / Script", "Review Copy", "Production", "Ready to Edit", "Design / Editing", "Review Visual", "Ready to Post"];

export function Today() {
  const { user } = useAuth();
  const can = useCan();
  const t = useT();
  const nav = useNavigate();
  const owner = user?.staff_role === "owner";
  const [who, setWho] = useState<"mine" | "all">("mine");
  const q = who === "all" ? "?all=1" : "";
  const plan = useApi<{ today: string; items: TodayItem[] }>(can("content") ? `/admin/plan/today${q}` : null);
  const work = useApi<MyWork>(`/admin/my-work${q}`);
  const { notify, node } = useNotify();

  const error = plan.error ?? work.error;
  if (error) return <ErrorState message={error} onRetry={() => { plan.reload(); work.reload(); }} />;
  const loading = (can("content") && !plan.data) || !work.data;
  const today = work.data?.today ?? plan.data?.today ?? "";
  const act = async (fn: () => Promise<unknown>, reload: () => void) => { try { await fn(); reload(); } catch (e: any) { notify(e.message, "err"); } };

  const itemAction = (i: TodayItem) => {
    if (i.kind === "task") return <Btn size="sm" onClick={() => void act(() => api(`/admin/tasks/${i.id}`, { method: "PUT", body: { status: "done" } }), plan.reload)}>Done</Btn>;
    const at = STEPS.indexOf(i.progress ?? "");
    const next = at >= 0 ? STEPS[at + 1] : undefined;
    return next
      ? <Btn size="sm" onClick={() => void act(() => api(`/admin/plan/cards/${i.id}`, { method: "PATCH", body: { progress: next } }), plan.reload)}>Move to {next}</Btn>
      : <Link to={`/planning?card=${i.id}`} className="inline-flex min-h-11 items-center px-2 text-xs text-ink2 underline">{t("Open card")}</Link>;
  };
  const openChat = (f: FollowUp) => { setAccountId(f.wa_account_id); nav(`/crm/inbox?c=${encodeURIComponent(f.phone)}`); };

  const dated: Dated[] = [
    ...(plan.data?.items ?? []).map((i) => ({
      key: `${i.kind}-${i.id}`, date: i.date ?? "", overdue: !!i.overdue,
      row: <ItemRow key={`${i.kind}-${i.id}`} item={i} action={itemAction(i)} extra={<><span>{i.client_name}</span><ProjectChip id={i.project_id} title={i.project_title} /></>} />,
    })),
    ...(work.data?.followups ?? []).map((f) => ({
      key: `fu-${f.id}`, date: f.due_date, overdue: f.overdue,
      row: (
        <li key={`fu-${f.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
          <div className="min-w-0 flex-1 basis-48">
            <p className="truncate text-sm font-medium text-ink">{f.title}</p>
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
              <Pill tone="neutral">{t("Follow-up")}</Pill>
              <span className="tnum">+{f.phone}</span>
              <span className={f.overdue ? "font-semibold text-crit" : ""}>{f.overdue ? t("Late, ") : ""}{shortDay(f.due_date)}</span>
              {who === "all" && <span>{f.assignee_name ?? t("No owner")}</span>}
            </p>
          </div>
          <Btn size="sm" tone="ghost" onClick={() => openChat(f)}>Open chat</Btn>
          <Btn size="sm" onClick={() => void act(() => api(`/crm-tasks/${f.id}?account=${f.wa_account_id}`, { method: "PATCH", body: { done: true } }), work.reload)}>Done</Btn>
        </li>
      ),
    })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));

  const waiting: ReactNode[] = [
    ...(work.data?.mentions ?? []).map((m) => (
      <li key={`men-${m.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate text-sm font-medium text-ink">{m.title}</p>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <Pill tone="accent">{m.by_name ?? t("Someone")} {t("mentioned you in")}</Pill>
            {m.client_name && <span>{m.client_name}</span>}
          </p>
        </div>
        <Link to={m.project_id ? `/projects/${m.project_id}` : "/board"} onClick={() => void api("/admin/my-work/mentions/seen", { body: { ids: [m.id] } })} className="inline-flex min-h-11 items-center px-2 text-xs text-ink2 underline">{t("Open page")}</Link>
        <Btn tone="ghost" size="sm" onClick={() => void act(() => api("/admin/my-work/mentions/seen", { body: { ids: [m.id] } }), work.reload)}>{t("Dismiss")}</Btn>
      </li>
    )),
    ...(work.data?.revisions ?? []).map((r) => (
      <li key={`rev-${r.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate text-sm font-medium text-ink">{r.title}</p>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <Pill tone="warn">{t("Changes requested")}</Pill>
            <span>{r.client_name}</span>
            {who === "all" && r.created_by_name && <span>{r.created_by_name}</span>}
          </p>
        </div>
        <Link to={`/c/${r.client_id}/approvals?req=${r.id}`} className="inline-flex min-h-11 items-center px-2 text-xs text-ink2 underline">{t("Open approval")}</Link>
      </li>
    )),
    ...(work.data?.alerts ?? []).map((a) => (
      <li key={`al-${a.client_id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate text-sm font-medium text-ink">{a.client_name}</p>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <Pill tone="crit">{a.open} {t(a.open === 1 ? "open alert" : "open alerts")}</Pill>
          </p>
        </div>
        <Link to={`/c/${a.client_id}/creatives#needs-action`} className="inline-flex min-h-11 items-center px-2 text-xs text-ink2 underline">{t("See alerts")}</Link>
      </li>
    )),
  ];

  const group = (title: string, list: Dated[]) => list.length > 0 && (
    <section>
      <SectionTitle right={<span className="tnum text-xs text-muted">{list.length}</span>}>{title}</SectionTitle>
      <RowList>{list.map((d) => d.row)}</RowList>
    </section>
  );
  const nothing = !loading && dated.length === 0 && waiting.length === 0;

  return (
    <div className="space-y-4">
      {node}
      <TasksNav />
      <PageHeader title="My tasks" subtitle="What is waiting on you first, then late, today and the next seven days."
        actions={owner ? <Segmented label="Whose items" value={who} onChange={setWho} options={[{ value: "mine", label: "Mine" }, { value: "all", label: "Everyone" }]} /> : undefined} />
      {work.data?.followups_error && <Callout tone="warn" compact>CRM follow-ups could not be loaded: the WhatsApp gateway did not answer.</Callout>}
      {loading ? <CardSkeleton lines={5} /> : nothing ? (
        <Empty icon="checkCircle" title="Nothing waiting" hint={who === "mine" ? "Nothing of yours is waiting, late or due this week. Items appear here when you are their owner and they have a date." : "Nothing is waiting, late or due this week."} />
      ) : (
        <>
          {waiting.length > 0 && (
            <section>
              <SectionTitle right={<span className="tnum text-xs text-muted">{waiting.length}</span>}>Waiting on you</SectionTitle>
              <RowList>{waiting}</RowList>
            </section>
          )}
          {group("Late", dated.filter((d) => d.overdue))}
          {group("Today", dated.filter((d) => !d.overdue && d.date === today))}
          {group("This week", dated.filter((d) => !d.overdue && d.date !== today))}
        </>
      )}
    </div>
  );
}
