// The agent's remaining tabs: Settings, Delivery, Auto Grader, Stickers, Auto Follow-up, Rule-Based. Sample content only (aiSample.ts);
// every switch changes the screen but nothing is saved or connected yet.
import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/ui/native-select";
import { Btn, Empty, Panel, Pill, RowList, useNotify } from "../../../components/kit";
import { CardSkeleton } from "../../../components/ui";
import { useCan } from "../../../lib/can";
import { useAiAgent } from "./api";
import { useT } from "../../../context/LangContext";
import { DELIVERY, FOLLOW_UP, NO_REPLY, SETTINGS_GROUPS } from "./aiSample";

export function SwitchRow({ name, what, on, set, disabled }: { name: string; what: string; on: boolean; set: (v: boolean) => void; disabled?: boolean }) {
  const t = useT();
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <Checkbox className="mt-0.5" checked={on} disabled={disabled} onCheckedChange={(v) => set(v === true)} aria-label={t(name)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{t(name)}</p>
        <p className="text-xs text-muted">{t(what)}</p>
      </div>
    </li>
  );
}

export function SettingsTab() {
  const t = useT();
  const { notify, node } = useNotify();
  const owner = useCan()("settings");
  const agent = useAiAgent();
  const [noReply, setNoReply] = useState(NO_REPLY[0].id);
  const [mine, setMine] = useState<Record<string, boolean>>({}); // what was just toggled, shown at once while it is saved
  const current = NO_REPLY.find((n) => n.id === noReply) ?? NO_REPLY[0];
  if (!agent.data) return agent.error ? <Empty icon="info" title="Could not load the agent" hint={agent.error} compact /> : <CardSkeleton />;
  const saved = agent.data.settings;
  const value = (i: { id: string; on: boolean }) => mine[i.id] ?? saved[i.id] ?? i.on;
  const toggle = async (id: string, v: boolean) => {
    setMine((m) => ({ ...m, [id]: v }));
    try {
      await agent.call("PUT", "/agent", { settings: { [id]: v } });
      agent.reload();
    } catch (e: any) {
      notify(e.message);
    } finally {
      setMine((m) => { const { [id]: _drop, ...rest } = m; return rest; });
    }
  };
  return (
    <div className="space-y-4">
      {!owner && <p className="px-1 text-xs text-muted">{t("Only an Owner can change these.")}</p>}
      {SETTINGS_GROUPS.map((g) => (
        <section key={g.title} className="space-y-2">
          <h2 className="px-1 text-xs font-semibold text-ink2">{t(g.title)}</h2>
          <RowList>{g.items.map((i) => <SwitchRow key={i.id} name={i.name} what={i.what} on={value(i)} disabled={!owner} set={(v) => void toggle(i.id, v)} />)}</RowList>
        </section>
      ))}
      <section className="space-y-2">
        <h2 className="px-1 text-xs font-semibold text-ink2">{t("When the AI has no reply")}</h2>
        <Panel className="space-y-2 p-4">
          <NativeSelect value={noReply} onChange={(e) => setNoReply(e.target.value)} aria-label={t("When the AI has no reply")}>
            {NO_REPLY.map((n) => <option key={n.id} value={n.id}>{t(n.name)}</option>)}
          </NativeSelect>
          <p className="text-xs text-muted">{t(current.what)}</p>
          <p className="text-xs text-muted">{t("This choice is not saved yet.")}</p>
        </Panel>
      </section>
      {node}
    </div>
  );
}

export function DeliveryTab() {
  const t = useT();
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(DELIVERY.map((d) => [d.id, d.on])));
  return (
    <section className="space-y-2">
      <p className="px-1 text-xs text-muted">{t("Choose which channels this agent answers on.")}</p>
      <RowList>
        {DELIVERY.map((d) => (
          <li key={d.id} className="flex items-center gap-3 px-4 py-3">
            <Checkbox checked={on[d.id]} onCheckedChange={(v) => setOn((s) => ({ ...s, [d.id]: v === true }))} aria-label={t(d.name)} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink">{t(d.name)}</p>
              <p className="text-xs text-muted">{t(d.kind)}</p>
            </div>
            <Pill tone={d.connected ? "good" : "neutral"} dot size="sm">{t(d.connected ? "Connected" : "Not connected")}</Pill>
          </li>
        ))}
      </RowList>
    </section>
  );
}

export function FollowUpTab() {
  const t = useT();
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(FOLLOW_UP.map((f) => [f.id, f.on])));
  return (
    <section className="space-y-2">
      <p className="px-1 text-xs text-muted">{t("The AI follows up when a customer goes quiet.")}</p>
      <RowList>{FOLLOW_UP.map((f) => <SwitchRow key={f.id} name={f.name} what={f.what} on={on[f.id]} set={(v) => setOn((s) => ({ ...s, [f.id]: v }))} />)}</RowList>
    </section>
  );
}

/** Tabs that start empty (as in the product being replicated): an honest empty state with the action that will fill it. */
export function EmptyTab({ kind }: { kind: "grader" | "stickers" | "rules" }) {
  const t = useT();
  const { notify, node } = useNotify();
  const copy = {
    grader: { title: "No tests yet", hint: "Tests replay sample chats and score the answers, so a change cannot quietly make the agent worse.", action: "Add test" },
    stickers: { title: "No stickers yet", hint: "Add stickers the agent can send, and say when each one fits.", action: "Add sticker" },
    rules: { title: "No rules yet", hint: "Rules run before the AI: a keyword or a label sends a fixed reply or hands the chat to a person.", action: "Add rule" },
  }[kind];
  return (
    <>
      <Empty icon="info" title={copy.title} hint={copy.hint} compact action={<Btn tone="secondary" onClick={() => notify(t("Sample screen: nothing is connected yet."))}>{t(copy.action)}</Btn>} />
      {node}
    </>
  );
}
