// AI settings: the choices that apply to every agent and chat, grouped like the product being replicated. Sample content only (aiSample.ts);
// nothing is saved yet.
import { useState } from "react";
import { Btn, Empty, Panel, Pill, RowList, useNotify } from "../../../components/kit";
import { CardSkeleton } from "../../../components/ui";
import { useCan } from "../../../lib/can";
import { useAiAgent, type AiMode } from "./api";
import { PageHeader } from "../../../components/PageHeader";
import { Segmented } from "../../../components/Segmented";
import { useT } from "../../../context/LangContext";
import { SwitchRow } from "./AgentTabs";
import { GLOBAL_SECTIONS, GLOBAL_SWITCHES, MODES, VERSION_LIST } from "./aiSample";

type Section = (typeof GLOBAL_SECTIONS)[number]["value"];

function Switches({ id }: { id: string }) {
  const list = GLOBAL_SWITCHES[id];
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(list.map((x) => [x.id, x.on])));
  return <RowList>{list.map((x) => <SwitchRow key={x.id} name={x.name} what={x.what} on={on[x.id]} set={(v) => setOn((s) => ({ ...s, [x.id]: v }))} />)}</RowList>;
}

/** The mode is the one setting here that is stored: it is what the agent will obey once the bot is connected. */
function ModePanel() {
  const t = useT();
  const { notify, node } = useNotify();
  const owner = useCan()("settings");
  const agent = useAiAgent();
  const [saving, setSaving] = useState(false);
  if (!agent.data) return agent.error ? <Empty icon="info" title="Could not load the agent" hint={agent.error} compact /> : <CardSkeleton />;
  const mode = agent.data.mode;
  const pick = async (m: AiMode) => {
    setSaving(true);
    try { await agent.call("PUT", "/agent", { mode: m }); agent.reload(); } catch (e: any) { notify(e.message); } finally { setSaving(false); }
  };
  return (
    <Panel className="space-y-3 p-4">
      <h2 className="text-sm font-semibold text-ink">{t("Business mode")}</h2>
      {owner ? <Segmented value={mode} onChange={(m) => !saving && void pick(m as AiMode)} options={MODES.map((m) => ({ value: m.id, label: m.name }))} label="Business mode" /> : <Pill tone="neutral">{t(MODES.find((m) => m.id === mode)?.name ?? "")}</Pill>}
      <p className="text-xs text-muted">{t(MODES.find((m) => m.id === mode)?.what ?? "")}</p>
      <p className="text-xs text-muted">{t("The bot is not connected yet. This saves the choice only; nothing answers customers.")}</p>
      {node}
    </Panel>
  );
}

export function AiSettings() {
  const t = useT();
  const { notify, node } = useNotify();
  const [section, setSection] = useState<Section>("mode");
  const sample = () => notify(t("Sample screen: nothing is connected yet."));
  return (
    <div className="min-h-0 space-y-4 overflow-y-auto">
      <PageHeader title="AI settings" subtitle="Choices that apply to every agent and chat. Sample screens: nothing here is connected yet." />
      <div className="overflow-x-auto pb-1"><Segmented value={section} onChange={setSection} options={GLOBAL_SECTIONS} label="AI settings sections" /></div>
      {section === "mode" && <ModePanel />}
      {(section === "chats" || section === "labels" || section === "csat") && <Switches key={section} id={section} />}
      {section === "replies" && (
        <>
          <Switches key="replies" id="replies" />
          <Empty icon="info" title="No quick replies yet" hint="Create reusable replies so the team can answer in one tap." compact action={<Btn tone="secondary" onClick={sample}>{t("New quick reply")}</Btn>} />
        </>
      )}
      {section === "webhook" && (
        <RowList>
          <li className="flex items-center gap-3 px-4 py-3"><div className="min-w-0 flex-1"><p className="text-sm font-medium text-ink">{t("Webhook bridge")}</p><p className="text-xs text-muted">{t("Where inbound and outbound messages are delivered.")}</p></div><Btn tone="secondary" onClick={sample}>{t("Manage")}</Btn></li>
          <li className="flex items-center gap-3 px-4 py-3"><div className="min-w-0 flex-1"><p className="text-sm font-medium text-ink">{t("Delivery log")}</p><p className="text-xs text-muted">{t("Every delivery and its result.")}</p></div><Btn tone="secondary" onClick={sample}>{t("View log")}</Btn></li>
        </RowList>
      )}
      {section === "history" && (
        <RowList>
          {VERSION_LIST.map((v) => (
            <li key={v.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1"><p className="text-sm font-medium text-ink">{t(v.name)}</p><p className="truncate text-xs text-muted">{t(v.note)} · {t(v.when)}</p></div>
              {v.state === "live" && <Pill tone="good" dot size="sm">{t("Live")}</Pill>}
              {v.state === "old" && <Btn tone="ghost" onClick={sample}>{t("Restore")}</Btn>}
            </li>
          ))}
        </RowList>
      )}
      {node}
    </div>
  );
}
