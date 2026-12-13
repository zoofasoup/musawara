// What to do now: overdue, today, and this week, across content and tasks, each with the big project it belongs to.
import { useState } from "react";
import { Link } from "react-router-dom";
import { Segmented } from "../../components/Segmented";
import { PageHeader } from "../../components/PageHeader";
import { CardSkeleton, ErrorState, SectionTitle } from "../../components/ui";
import { Btn, Empty, RowList, useNotify } from "../../components/kit";
import { useAuth } from "../../context/AuthContext";
import { api, useApi } from "../../lib/api";
import { ProjectChip, type Item } from "./shared";
import { ItemRow } from "./ItemRow";
import { TasksNav } from "../../components/TasksNav";

type TodayItem = Item & { project_title: string | null; client_name: string };
// The steps a person moves content through; Scheduled and Posted belong to Publish, so the button stops before them.
const STEPS = ["Ideation", "Copy / Script", "Review Copy", "Production", "Ready to Edit", "Design / Editing", "Review Visual", "Ready to Post"];

export function Today() {
  const { user } = useAuth();
  const [who, setWho] = useState<"mine" | "all">("mine");
  const data = useApi<{ today: string; items: TodayItem[] }>(`/admin/plan/today${who === "all" ? "?all=1" : ""}`);
  const { notify, node } = useNotify();

  if (data.error) return <ErrorState message={data.error} onRetry={data.reload} />;
  const items = data.data?.items ?? [];
  const t = data.data?.today ?? "";
  const act = async (fn: () => Promise<unknown>) => { try { await fn(); data.reload(); } catch (e: any) { notify(e.message, "err"); } };

  const action = (i: TodayItem) => {
    if (i.kind === "task") return <Btn size="sm" onClick={() => void act(() => api(`/admin/tasks/${i.id}`, { method: "PUT", body: { status: "done" } }))}>Done</Btn>;
    const at = STEPS.indexOf(i.progress ?? "");
    const next = at >= 0 ? STEPS[at + 1] : undefined;
    return next
      ? <Btn size="sm" onClick={() => void act(() => api(`/admin/plan/cards/${i.id}`, { method: "PATCH", body: { progress: next } }))}>Move to {next}</Btn>
      : <Link to="/planning" className="px-2 text-xs text-ink2 underline">Open in Content Plan</Link>;
  };
  const group = (title: string, list: TodayItem[]) => list.length > 0 && (
    <section>
      <SectionTitle right={<span className="tnum text-xs text-muted">{list.length}</span>}>{title}</SectionTitle>
      <RowList>
        {list.map((i) => <ItemRow key={`${i.kind}-${i.id}`} item={i} action={action(i)} extra={<><span>{i.client_name}</span><ProjectChip id={i.project_id} title={i.project_title} /></>} />)}
      </RowList>
    </section>
  );

  return (
    <div className="space-y-4">
      {node}
      <TasksNav />
      <PageHeader title="My tasks" subtitle="Late first, then today and the next seven days."
        actions={user?.staff_role === "owner" ? <Segmented label="Whose items" value={who} onChange={setWho} options={[{ value: "mine", label: "Mine" }, { value: "all", label: "Everyone" }]} /> : undefined} />
      {data.loading && !data.data ? <CardSkeleton lines={5} /> : items.length === 0 ? (
        <Empty icon="checkCircle" title="Nothing due" hint={who === "mine" ? "Nothing of yours is late or due this week. Items appear here when you are their owner and they have a date." : "Nothing is late or due this week."} />
      ) : (
        <>
          {group("Late", items.filter((i) => i.overdue))}
          {group("Today", items.filter((i) => !i.overdue && i.date === t))}
          {group("This week", items.filter((i) => !i.overdue && i.date !== t))}
        </>
      )}
    </div>
  );
}
