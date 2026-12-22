// The agent's steps, rules and tools, stored per agent (shared/aiFlow.ts). Starts nearly blank; a template is only a head start.
// Steps are edited by hand, dragged (or moved with the arrows) into order. Only an Owner can change them.
import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Btn, Empty, Panel, Pill, RowList, Sheet, useNotify } from "../../../components/kit";
import { FormField } from "../../../components/FormField";
import { Segmented } from "../../../components/Segmented";
import { CardSkeleton } from "../../../components/ui";
import { useT } from "../../../context/LangContext";
import { useCan } from "../../../lib/can";
import { LIMITS, TOOL_CATALOG, type Flow, type FlowStep } from "../../../../shared/aiFlow";
import { FlowMap } from "./FlowMap";
import { useAiFlow } from "./api";

type Ctl = ReturnType<typeof useAiFlow> & { flow: Flow; owner: boolean; run: (f: () => Promise<void>) => Promise<void> };

function useCtl(): { ctl: Ctl | null; error?: string; node: React.ReactNode } {
  const f = useAiFlow();
  const owner = useCan()("settings");
  const { notify, node } = useNotify();
  const run = async (fn: () => Promise<void>) => { try { await fn(); } catch (e: any) { notify(e.message); } };
  return { ctl: f.flow ? { ...f, flow: f.flow, owner, run } : null, error: f.error, node };
}

const newId = (steps: FlowStep[]) => { let n = steps.length + 1; while (steps.some((s) => s.id === `s${n}`)) n++; return `s${n}`; };

function StepSheet({ step, ctl, onClose }: { step: FlowStep; ctl: Ctl; onClose: () => void }) {
  const t = useT();
  const [d, setD] = useState(step);
  const set = (k: keyof FlowStep) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }));
  const first = ctl.flow.steps[0].id === step.id;
  const save = () => ctl.run(async () => { await ctl.save({ ...ctl.flow, steps: ctl.flow.steps.map((s) => (s.id === d.id ? d : s)) }); onClose(); });
  const remove = () => ctl.run(async () => { await ctl.save({ ...ctl.flow, steps: ctl.flow.steps.filter((s) => s.id !== step.id) }); onClose(); });
  const ro = !ctl.owner;
  return (
    <Sheet title={step.name || t("Untitled step")} onClose={onClose}>
      <div className="space-y-4 text-sm">
        <FormField label="Step name"><Input value={d.name} readOnly={ro} maxLength={LIMITS.name} onChange={set("name")} aria-label={t("Step name")} /></FormField>
        <FormField label="When this step runs"><Textarea rows={2} value={d.when} readOnly={ro} maxLength={LIMITS.when} onChange={set("when")} aria-label={t("When this step runs")} /></FormField>
        <FormField label="What the AI does"><Textarea rows={7} value={d.does} readOnly={ro} maxLength={LIMITS.does} onChange={set("does")} aria-label={t("What the AI does")} /></FormField>
        <FormField label="Next steps"><Textarea rows={2} value={d.next} readOnly={ro} maxLength={LIMITS.next} onChange={set("next")} aria-label={t("Next steps")} /></FormField>
        {ro ? <p className="text-xs text-muted">{t("Only an Owner can change these.")}</p> : (
          <div className="flex flex-wrap justify-between gap-2">
            <Btn tone="danger" disabled={first} onClick={() => void remove()}>{t("Delete step")}</Btn>
            <Btn tone="primary" disabled={!d.name.trim()} onClick={() => void save()}>{t("Save")}</Btn>
          </div>
        )}
        {first && !ro && <p className="text-xs text-muted">{t("The first step cannot be deleted. Every chat starts here.")}</p>}
      </div>
    </Sheet>
  );
}

function TemplateSheet({ ctl, onClose }: { ctl: Ctl; onClose: () => void }) {
  const t = useT();
  return (
    <Sheet title={t("Start from a template")} onClose={onClose}>
      <p className="mb-3 text-sm text-muted">{t("A template is copied into this agent. It replaces the steps, rules and tools you have now, and you can change everything afterwards.")}</p>
      <RowList>
        {ctl.templates.map((x) => (
          <li key={x.id}>
            <Btn tone="ghost" onClick={() => void ctl.run(async () => { await ctl.applyTemplate(x.id); onClose(); })} className="h-auto min-h-14 w-full justify-start gap-3 whitespace-normal rounded-none px-4 py-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink">{t(x.name)}{ctl.flow.template === x.id && <span className="ml-2 align-middle"><Pill tone="neutral" size="sm">{t("In use")}</Pill></span>}</span>
                <span className="block text-xs font-normal text-muted">{t(x.about)}</span>
              </span>
            </Btn>
          </li>
        ))}
      </RowList>
    </Sheet>
  );
}

function StepRow({ n, step, ctl, open, drag }: { n: number; step: FlowStep; ctl: Ctl; open: (s: FlowStep) => void; drag: { from: number | null; set: (i: number | null) => void; drop: (to: number) => void } }) {
  const t = useT();
  const last = ctl.flow.steps.length - 1;
  const move = (to: number) => ctl.run(() => ctl.save({ ...ctl.flow, steps: reorder(ctl.flow.steps, n - 1, to) }));
  return (
    <li draggable={ctl.owner} onDragStart={() => drag.set(n - 1)} onDragEnd={() => drag.set(null)} onDragOver={(e) => drag.from !== null && e.preventDefault()} onDrop={() => drag.drop(n - 1)}
      className={`flex items-center ${drag.from === n - 1 ? "opacity-50" : ""}`}>
      <Btn tone="ghost" onClick={() => open(step)} className="h-auto min-h-14 min-w-0 flex-1 justify-start gap-3 whitespace-normal rounded-none px-4 py-3 text-left">
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface3 text-xs font-semibold text-ink2">{n}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{step.name ? t(step.name) : t("Untitled step")}</span>
          <span className="block truncate text-xs font-normal text-muted">{step.when ? t(step.when) : t("Not written yet")}</span>
        </span>
      </Btn>
      {ctl.owner && (
        <span className="flex shrink-0 pr-2">
          <Btn tone="ghost" size="sm" disabled={n === 1} onClick={() => void move(n - 2)} aria-label={t("Move up")}>↑</Btn>
          <Btn tone="ghost" size="sm" disabled={n - 1 === last} onClick={() => void move(n)} aria-label={t("Move down")}>↓</Btn>
        </span>
      )}
    </li>
  );
}

function reorder<T>(a: T[], from: number, to: number): T[] {
  const c = [...a];
  const [x] = c.splice(from, 1);
  c.splice(to, 0, x);
  return c;
}

function Rules({ ctl }: { ctl: Ctl }) {
  const t = useT();
  const f = ctl.flow;
  const [always, setAlways] = useState(f.always.join("\n"));
  const [never, setNever] = useState(f.never.join("\n"));
  const [style, setStyle] = useState(f.style);
  const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
  const dirty = always !== f.always.join("\n") || never !== f.never.join("\n") || style !== f.style;
  return (
    <Panel className="space-y-4 p-4">
      <div>
        <h2 className="text-sm font-semibold text-ink">{t("Rules for every step")}</h2>
        <p className="mt-0.5 text-xs text-muted">{t("These apply in every step. Write one rule per line.")}</p>
      </div>
      <FormField label={<Pill tone="good" size="sm">{t("Always")}</Pill>}><Textarea rows={3} value={always} readOnly={!ctl.owner} onChange={(e) => setAlways(e.target.value)} aria-label={t("Always")} /></FormField>
      <FormField label={<Pill tone="crit" size="sm">{t("Never do")}</Pill>}><Textarea rows={4} value={never} readOnly={!ctl.owner} onChange={(e) => setNever(e.target.value)} aria-label={t("Never do")} /></FormField>
      <FormField label="Conversation style"><Textarea rows={2} value={style} readOnly={!ctl.owner} maxLength={LIMITS.style} onChange={(e) => setStyle(e.target.value)} aria-label={t("Conversation style")} /></FormField>
      {ctl.owner && <div className="flex justify-end"><Btn tone="primary" disabled={!dirty} onClick={() => void ctl.run(() => ctl.save({ ...f, always: lines(always), never: lines(never), style }))}>{t("Save rules")}</Btn></div>}
    </Panel>
  );
}

export function StepsPart() {
  const t = useT();
  const { ctl, error, node } = useCtl();
  const [view, setView] = useState<"list" | "map">("list");
  const [open, setOpen] = useState<FlowStep | null>(null);
  const [tpl, setTpl] = useState(false);
  const [from, setFrom] = useState<number | null>(null);
  if (!ctl) return error ? <Empty icon="info" title="Could not load the agent" hint={error} compact /> : <CardSkeleton />;
  const steps = ctl.flow.steps;
  const add = () => ctl.run(async () => {
    const s: FlowStep = { id: newId(steps), name: t("New step"), when: "", does: "", next: "" };
    await ctl.save({ ...ctl.flow, steps: [...steps, s] });
    setOpen(s);
  });
  const drop = (to: number) => { if (from !== null && from !== to) void ctl.run(() => ctl.save({ ...ctl.flow, steps: reorder(steps, from, to) })); setFrom(null); };
  const current = open ? steps.find((s) => s.id === open.id) ?? open : null;
  const empty = steps.length === 1 && !steps[0].does;
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented value={view} onChange={setView} options={[{ value: "list", label: "List" }, { value: "map", label: "Map" }]} label="Steps view" />
          {ctl.owner && <div className="flex gap-2"><Btn tone="secondary" onClick={() => setTpl(true)}>{t("Start from a template")}</Btn><Btn tone="secondary" onClick={() => void add()} disabled={steps.length >= LIMITS.steps}>{t("Add step")}</Btn></div>}
        </div>
        {empty && <p className="rounded-2xl bg-surface p-4 text-sm text-muted shadow-[var(--shadow-soft)]">{t("This agent has no steps yet. Open the first step and write what the AI should do, or start from a template for your kind of business.")}</p>}
        {view === "list" && <p className="px-1 text-xs text-muted">{t("Every chat starts at step 1, then moves to the step that fits. Open a step to edit it, and drag it to change the order.")}</p>}
        {view === "list"
          ? <RowList>{steps.map((s, i) => <StepRow key={s.id} n={i + 1} step={s} ctl={ctl} open={setOpen} drag={{ from, set: setFrom, drop }} />)}</RowList>
          : <FlowMap steps={steps} open={setOpen} />}
      </div>
      <Rules key={JSON.stringify([ctl.flow.always, ctl.flow.never, ctl.flow.style])} ctl={ctl} />
      {current && <StepSheet key={current.id} step={current} ctl={ctl} onClose={() => setOpen(null)} />}
      {tpl && <TemplateSheet ctl={ctl} onClose={() => setTpl(false)} />}
      {node}
    </div>
  );
}

export function ToolsPart() {
  const t = useT();
  const { ctl, error, node } = useCtl();
  if (!ctl) return error ? <Empty icon="info" title="Could not load the agent" hint={error} compact /> : <CardSkeleton />;
  const on = (id: string) => ctl.flow.tools[id] === true;
  const toggle = (id: string, v: boolean) => void ctl.run(() => ctl.save({ ...ctl.flow, tools: { ...ctl.flow.tools, [id]: v } }));
  const groups = Array.from(new Set(TOOL_CATALOG.map((x) => x.group)));
  return (
    <div className="space-y-4">
      <p className="px-1 text-xs text-muted">{t("Tools are what the AI may do beyond talking. Each one is connected to your own system later; until then it is only a switch.")}</p>
      {groups.map((g) => (
        <section key={g} className="space-y-2">
          <h2 className="px-1 text-xs font-semibold text-ink2">{t(g)}</h2>
          <RowList>{TOOL_CATALOG.filter((x) => x.group === g).map((x) => (
            <li key={x.id} className="flex items-center gap-3 px-4 py-3">
              <Checkbox checked={on(x.id)} disabled={!ctl.owner} onCheckedChange={(v) => toggle(x.id, v === true)} aria-label={t(x.name)} />
              <div className="min-w-0 flex-1"><p className="text-sm font-medium text-ink">{t(x.name)}</p><p className="text-xs text-muted">{t(x.what)}</p></div>
              <Pill tone={on(x.id) ? "good" : "neutral"} size="sm">{t(on(x.id) ? "Active" : "Off")}</Pill>
            </li>
          ))}</RowList>
        </section>
      ))}
      {node}
    </div>
  );
}
