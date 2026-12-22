// AI setup: one agent per number, set up in plain words. Stage 1 of the build: the screens, filled with sample content (aiSample.ts),
// connected to nothing. Three parts: the agent's steps and rules, its tools and its knowledge. Daily work is in AiInbox, numbers in AiReport.
import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Btn, Nested, Panel, Pill, RowList, Sheet, useNotify } from "../../../components/kit";
import { PageHeader } from "../../../components/PageHeader";
import { Segmented } from "../../../components/Segmented";
import { useT } from "../../../context/LangContext";
import { FlowMap } from "./FlowMap";
import { DeliveryTab, EmptyTab, FollowUpTab, SettingsTab } from "./AgentTabs";
import { ALWAYS, BRANCHES, CHAT_SAMPLE, HAND_OVER, KNOWLEDGE, NEVER, REPORT, STYLE, TOOLS, TRIAGE, VERSIONS, type FlowStep, type Tool } from "./aiSample";

type Part = "settings" | "delivery" | "spec" | "grader" | "knowledge" | "stickers" | "actions" | "followup" | "rules";
const PARTS = [
  { value: "spec" as const, label: "Agent Spec" },
  { value: "actions" as const, label: "Actions" },
  { value: "knowledge" as const, label: "Knowledge & Media" },
  { value: "settings" as const, label: "Settings" },
  { value: "delivery" as const, label: "Delivery" },
  { value: "grader" as const, label: "Auto Grader" },
  { value: "stickers" as const, label: "Stickers" },
  { value: "followup" as const, label: "Auto Follow-up" },
  { value: "rules" as const, label: "Rule-Based" },
];

function StepRow({ step, onOpen }: { step: FlowStep; onOpen: (s: FlowStep) => void }) {
  const t = useT();
  return (
    <li>
      <Btn tone="ghost" onClick={() => onOpen(step)} className="h-auto min-h-14 w-full justify-start gap-3 whitespace-normal rounded-none px-4 py-3 text-left">
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface3 text-xs font-semibold text-ink2">{step.id}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{t(step.name)}</span>
          <span className="block truncate text-xs font-normal text-muted">{t(step.when)}</span>
        </span>
      </Btn>
    </li>
  );
}

function StepSheet({ step, onClose }: { step: FlowStep; onClose: () => void }) {
  const t = useT();
  return (
    <Sheet title={step.name} onClose={onClose}>
      <h2 className="mb-3 text-base font-semibold text-ink">{t(step.name)}</h2>
      <div className="space-y-4 text-sm">
        <div><p className="mb-1 text-xs font-semibold text-ink2">{t("When this step runs")}</p><p className="text-ink">{t(step.when)}</p></div>
        <div><p className="mb-1 text-xs font-semibold text-ink2">{t("What the AI does")}</p><Textarea readOnly rows={7} value={step.does} aria-label={t("What the AI does")} /></div>
        <div><p className="mb-1 text-xs font-semibold text-ink2">{t("Next steps")}</p><p className="text-ink">{t(step.next)}</p></div>
      </div>
    </Sheet>
  );
}

function Rules() {
  const t = useT();
  return (
    <Panel className="space-y-4 p-4">
      <div>
        <h2 className="text-sm font-semibold text-ink">{t("Rules for every step")}</h2>
        <p className="mt-0.5 text-xs text-muted">{t("These apply in every step. A change goes into a change request first.")}</p>
      </div>
      <div className="space-y-2">
        <p className="flex items-center gap-2 text-xs font-semibold text-ink2"><Pill tone="good" size="sm">{t("Always")}</Pill></p>
        <ul className="space-y-2 text-sm text-ink">{ALWAYS.map((a) => <li key={a}>{t(a)}</li>)}</ul>
      </div>
      <div className="space-y-2">
        <p className="flex items-center gap-2 text-xs font-semibold text-ink2"><Pill tone="crit" size="sm">{t("Never")}</Pill></p>
        <ul className="space-y-2 text-sm text-ink">{NEVER.map((a) => <li key={a}>{t(a)}</li>)}</ul>
      </div>
      <div>
        <p className="mb-1 text-xs font-semibold text-ink2">{t("Conversation style")}</p>
        <p className="text-sm text-ink">{t(STYLE)}</p>
      </div>
    </Panel>
  );
}

function ChangeChat({ notify }: { notify: (text: string) => void }) {
  const t = useT();
  const [text, setText] = useState("");
  return (
    <div className="flex min-h-0 flex-col">
      <h2 className="text-sm font-semibold text-ink">{t("Change the agent")}</h2>
      <p className="mt-0.5 text-xs text-muted">{t("Describe the change in your own words. It is prepared as a draft you can compare before it goes live.")}</p>
      <div className="mt-3 flex-1 space-y-2">
        {CHAT_SAMPLE.map((m, i) => (
          <p key={i} className={`max-w-[92%] rounded-2xl px-3 py-2 text-sm ${m.who === "you" ? "ml-auto bg-surface3 text-ink" : "bg-surface text-ink shadow-[var(--shadow-soft)]"}`}>{m.text}</p>
        ))}
      </div>
      <div className="mt-3 flex items-end gap-2">
        <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Describe the change…")} aria-label={t("Describe the change")} className="min-h-11" />
        <Btn tone="secondary" disabled={!text.trim()} onClick={() => { notify("Sample screen: nothing is sent yet."); setText(""); }}>{t("Send")}</Btn>
      </div>
    </div>
  );
}

function StepsPart({ open }: { open: (s: FlowStep) => void }) {
  const t = useT();
  const [view, setView] = useState<"list" | "map">("list");
  return (
    <div className="space-y-2">
      <Segmented value={view} onChange={setView} options={[{ value: "list", label: "List" }, { value: "map", label: "Map" }]} label="Steps view" />
      {view === "list" && <p className="px-1 text-xs text-muted">{t("Every chat starts at step 1, then moves to the step that fits. Open a step to read what the AI does.")}</p>}
      {view === "list" ? <RowList>{[TRIAGE, ...BRANCHES, HAND_OVER].map((x) => <StepRow key={x.id} step={x} onOpen={open} />)}</RowList> : <FlowMap open={open} />}
    </div>
  );
}

function ToolsPart() {
  const t = useT();
  const [state, setState] = useState<Record<string, boolean>>(() => Object.fromEntries(TOOLS.map((x) => [x.id, x.on])));
  const groups = Array.from(new Set(TOOLS.map((x) => x.group)));
  const row = (x: Tool) => (
    <li key={x.id} className="flex items-center gap-3 px-4 py-3">
      <Checkbox checked={state[x.id]} onCheckedChange={(v) => setState((s) => ({ ...s, [x.id]: v === true }))} aria-label={t(x.name)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{t(x.name)}</p>
        <p className="text-xs text-muted">{t(x.what)}</p>
      </div>
      <Pill tone={state[x.id] ? "good" : "neutral"} size="sm">{t(state[x.id] ? "Active" : "Off")}</Pill>
    </li>
  );
  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <section key={g} className="space-y-2">
          <h2 className="px-1 text-xs font-semibold text-ink2">{t(g)}</h2>
          <RowList>{TOOLS.filter((x) => x.group === g).map(row)}</RowList>
        </section>
      ))}
    </div>
  );
}

function KnowledgePart() {
  const t = useT();
  return (
    <RowList>
      {KNOWLEDGE.map((k) => (
        <li key={k.name} className="flex items-center gap-3 px-4 py-3">
          <p className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{t(k.name)}</p>
          <Pill tone="neutral" size="sm">{t(k.kind)}</Pill>
          <span className="w-14 shrink-0 text-right text-xs text-muted">{k.updated}</span>
        </li>
      ))}
    </RowList>
  );
}

export function KnowledgeList() { return <KnowledgePart />; }

export function ReportPart() {
  const t = useT();
  const pct = (n: number) => Math.round((n / REPORT.total) * 100);
  const bars = [
    { label: "A person replied", n: REPORT.person, cls: "bg-accent" },
    { label: "Only the AI replied", n: REPORT.ai, cls: "bg-good" },
    { label: "Still waiting", n: REPORT.waiting, cls: "bg-warn" },
  ];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Nested title="Chats this week"><p className="tnum text-2xl font-semibold text-ink">{REPORT.total}</p></Nested>
        <Nested title="Answered by the AI"><p className="tnum text-2xl font-semibold text-ink">{pct(REPORT.ai)}%</p></Nested>
        <Nested title="Still waiting"><p className="tnum text-2xl font-semibold text-ink">{pct(REPORT.waiting)}%</p></Nested>
      </div>
      <Panel className="space-y-3 p-4">
        <h2 className="text-sm font-semibold text-ink">{t("Who answered")}</h2>
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface3" role="img" aria-label={t("Who answered")}>
          {bars.map((b) => <span key={b.label} className={`${b.cls} h-full`} style={{ width: `${pct(b.n)}%` }} />)}
        </div>
        <ul className="grid gap-2 text-sm sm:grid-cols-3">
          {bars.map((b) => (
            <li key={b.label} className="flex items-center gap-2 text-ink">
              <span className={`${b.cls} h-2.5 w-2.5 shrink-0 rounded-full`} />
              <span className="min-w-0 flex-1 truncate">{t(b.label)}</span>
              <span className="tnum text-muted">{b.n}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">{t("Sample numbers, not real chats.")}</p>
      </Panel>
    </div>
  );
}

export function AgentPage() {
  const t = useT();
  const { notify, node } = useNotify();
  const [part, setPart] = useState<Part>("spec");
  const [chat, setChat] = useState(false);
  const [step, setStep] = useState<FlowStep | null>(null);
  const sample = () => notify(t("Sample screen: nothing is connected yet."));
  return (
    <div className="min-h-0 space-y-4 overflow-y-auto">
      <PageHeader
        title="Default agent"
        subtitle="How the agent answers for this number. Sample screens: nothing here is connected yet."
        actions={<>
          <Pill tone="good" dot>{VERSIONS.live}</Pill>
          <Btn tone="secondary" onClick={() => setChat(true)}>{t("Change with chat")}</Btn>
          <Btn tone="secondary" onClick={sample}>{t("Compare")}</Btn>
          <Btn tone="primary" onClick={sample}>{t("Request change")}</Btn>
        </>}
      />
      <div className="overflow-x-auto pb-1"><Segmented value={part} onChange={setPart} options={PARTS} label="Agent sections" /></div>
      {part === "spec" && <><StepsPart open={setStep} /><Rules /></>}
      {part === "actions" && <ToolsPart />}
      {part === "knowledge" && <KnowledgePart />}
      {part === "settings" && <SettingsTab />}
      {part === "delivery" && <DeliveryTab />}
      {part === "followup" && <FollowUpTab />}
      {(part === "grader" || part === "stickers" || part === "rules") && <EmptyTab kind={part} />}
      {step && <StepSheet step={step} onClose={() => setStep(null)} />}
      {chat && <Sheet title={t("Change the agent")} onClose={() => setChat(false)}><ChangeChat notify={(x) => notify(t(x))} /></Sheet>}
      {node}
    </div>
  );
}
