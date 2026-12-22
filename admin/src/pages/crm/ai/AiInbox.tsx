// AI inbox: the daily screen. Chats the agent handles, with its draft replies waiting for a person to approve. Sample content only (aiSample.ts);
// stage 2 reads the real conversations of the selected number and sends the approved reply.
import { useMemo, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Btn, Empty, Panel, Pill, RowList, useNotify, type Tone } from "../../../components/kit";
import { PageHeader } from "../../../components/PageHeader";
import { Segmented } from "../../../components/Segmented";
import { useT } from "../../../context/LangContext";
import { INBOX, type InboxChat, type InboxState } from "./aiSample";

type Filter = "all" | "draft" | "on" | "off";
const FILTERS = [
  { value: "all" as const, label: "All" },
  { value: "draft" as const, label: "Needs approval" },
  { value: "on" as const, label: "AI on" },
  { value: "off" as const, label: "AI off" },
];
const STATE: Record<InboxState, { label: string; tone: Tone }> = {
  draft: { label: "Reply waiting", tone: "warn" },
  answered: { label: "AI answered", tone: "good" },
  handed: { label: "Handed over", tone: "accent" },
  off: { label: "AI off", tone: "neutral" },
};

function Thread({ chat, ai, setAi, notify }: { chat: InboxChat; ai: boolean; setAi: (v: boolean) => void; notify: (text: string) => void }) {
  const t = useT();
  const [draft, setDraft] = useState(chat.draft ?? "");
  const sample = () => notify(t("Sample screen: nothing is sent yet."));
  return (
    <Panel className="flex min-h-0 flex-col p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 truncate text-sm font-semibold text-ink">{chat.name}</h2>
        <label className="flex shrink-0 items-center gap-2 text-xs text-ink2">
          <Checkbox checked={ai} onCheckedChange={(v) => setAi(v === true)} aria-label={t("AI answers this chat")} />
          {t("AI answers this chat")}
        </label>
      </div>
      <div className="mt-3 flex-1 space-y-2">
        {chat.thread.map((m, i) => (
          <p key={i} className={`max-w-[88%] rounded-2xl px-3 py-2 text-sm ${m.who === "customer" ? "bg-surface3 text-ink" : "ml-auto bg-surface text-ink shadow-[var(--shadow-soft)]"}`}>{m.text}</p>
        ))}
      </div>
      {chat.draft ? (
        <div className="mt-3 space-y-2 rounded-2xl bg-surface3 p-3">
          <p className="text-xs font-semibold text-ink2">{t("Reply waiting for approval")}</p>
          <Textarea rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={t("Reply waiting for approval")} />
          <p className="text-xs text-muted">{t("Used: package lookup. Rules checked: no price without a lookup, no account number.")}</p>
          <div className="flex flex-wrap gap-2">
            <Btn tone="primary" onClick={sample}>{t("Approve and send")}</Btn>
            <Btn tone="secondary" onClick={sample}>{t("Hand over to a person")}</Btn>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-xs text-muted">{t(ai ? "The AI replies on its own in this chat." : "The AI stays quiet in this chat. A person replies.")}</p>
      )}
    </Panel>
  );
}

export function AiInbox() {
  const t = useT();
  const { notify, node } = useNotify();
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<number | null>(INBOX[0].id);
  const [aiById, setAiById] = useState<Record<number, boolean>>(() => Object.fromEntries(INBOX.map((c) => [c.id, c.ai])));
  const shown = useMemo(
    () => INBOX.filter((c) => (filter === "draft" ? c.state === "draft" : filter === "on" ? aiById[c.id] : filter === "off" ? !aiById[c.id] : true)),
    [filter, aiById]
  );
  const chat = INBOX.find((c) => c.id === open && shown.some((s) => s.id === c.id));
  return (
    <div className="min-h-0 space-y-4 overflow-y-auto">
      <PageHeader title="AI inbox" subtitle="Chats the agent handles. Approve its drafts here. Sample screens: nothing here is connected yet." />
      <Segmented value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ ...f, badge: f.value === "draft" ? INBOX.filter((c) => c.state === "draft").length : undefined }))} label="Chat filter" />
      {shown.length === 0 ? (
        <Empty icon="check" title="Nothing here" hint="No chat matches this filter." compact />
      ) : (
        <div className="grid min-h-0 gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <RowList>
            {shown.map((c) => (
              <li key={c.id}>
                <Btn tone="ghost" onClick={() => setOpen(c.id)} aria-pressed={chat?.id === c.id} className={`h-auto min-h-16 w-full flex-col items-start justify-start gap-1 whitespace-normal rounded-none px-4 py-3 text-left ${chat?.id === c.id ? "bg-surface3" : ""}`}>
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-sm font-semibold text-ink">{c.name}</span>
                    <span className="shrink-0 text-xs font-normal text-muted">{c.time}</span>
                  </span>
                  <span className="line-clamp-1 w-full text-xs font-normal text-muted">{t(c.last)}</span>
                  <Pill tone={STATE[c.state].tone} size="sm">{t(aiById[c.id] || c.state !== "off" ? STATE[c.state].label : "AI off")}</Pill>
                </Btn>
              </li>
            ))}
          </RowList>
          {chat ? <Thread key={chat.id} chat={chat} ai={aiById[chat.id]} setAi={(v) => setAiById((s) => ({ ...s, [chat.id]: v }))} notify={notify} /> : <Empty icon="info" title="Pick a chat" hint="Open a chat to read it and approve the reply." compact />}
        </div>
      )}
      {node}
    </div>
  );
}
