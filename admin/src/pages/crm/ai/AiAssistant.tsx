// AI assistant: a chat for changing the agent in plain words. History of earlier chats on the left, the open chat in the middle, versions behind a
// button. A reply that proposes a change carries a Compare button; going live is a separate step. Sample content only (aiSample.ts): the reply is
// canned until stage 2 turns the words into a real draft.
import { useEffect, useRef, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Send, Sparkles } from "@/lib/icons";
import { Btn, Pill, RowList, Sheet, useNotify } from "../../../components/kit";
import { PageHeader } from "../../../components/PageHeader";
import { useT } from "../../../context/LangContext";
import { ASSISTANT_CHATS, ASSISTANT_REPLY, ASSISTANT_STARTERS, DIFF_SAMPLE, VERSION_LIST, type AssistantMsg } from "./aiSample";

type Chat = { id: string; title: string; when: string; thread: AssistantMsg[] };

function History({ chats, openId, onOpen, onNew }: { chats: Chat[]; openId: string; onOpen: (id: string) => void; onNew: () => void }) {
  const t = useT();
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <Btn tone="secondary" onClick={onNew} className="w-full justify-start gap-2"><Plus className="h-4 w-4" />{t("New chat")}</Btn>
      <p className="px-1 pt-1 text-xs font-semibold text-ink2">{t("History")}</p>
      <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
        {chats.map((c) => (
          <li key={c.id}>
            <Btn tone="ghost" onClick={() => onOpen(c.id)} aria-pressed={c.id === openId} className={`h-auto min-h-11 w-full flex-col items-start justify-center gap-0 whitespace-normal px-3 py-2 text-left ${c.id === openId ? "bg-surface3" : ""}`}>
              <span className="w-full truncate text-sm font-medium text-ink">{t(c.title)}</span>
              <span className="text-xs font-normal text-muted">{t(c.when)}</span>
            </Btn>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bubble({ m, onCompare, onRequest }: { m: AssistantMsg; onCompare: () => void; onRequest: () => void }) {
  const t = useT();
  if (m.who === "you") return <p className="ml-auto max-w-[85%] rounded-2xl bg-surface3 px-4 py-2 text-sm text-ink">{t(m.text)}</p>;
  return (
    <div className="flex max-w-[92%] items-start gap-3">
      <span aria-hidden className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface3 text-ink2"><Sparkles className="h-4 w-4" /></span>
      <div className="min-w-0 space-y-2">
        <p className="text-sm text-ink">{t(m.text)}</p>
        {m.draft && <div className="flex flex-wrap gap-2"><Btn tone="secondary" size="sm" onClick={onCompare}>{t("Compare")}</Btn><Btn tone="secondary" size="sm" onClick={onRequest}>{t("Request change")}</Btn></div>}
      </div>
    </div>
  );
}

export function AiAssistant() {
  const t = useT();
  const { notify, node } = useNotify();
  const [chats, setChats] = useState<Chat[]>(ASSISTANT_CHATS);
  const [openId, setOpenId] = useState(ASSISTANT_CHATS[0].id);
  const [text, setText] = useState("");
  const [diff, setDiff] = useState(false);
  const [sheet, setSheet] = useState<"history" | "versions" | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const chat = chats.find((c) => c.id === openId) ?? chats[0];
  const sample = () => notify(t("Sample screen: nothing is connected yet."));
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [chat.thread.length, openId]);

  const newChat = () => {
    const id = `n${Date.now()}`;
    setChats((cs) => [{ id, title: "New chat", when: "Today", thread: [] }, ...cs]);
    setOpenId(id);
    setSheet(null);
  };
  const open = (id: string) => { setOpenId(id); setSheet(null); };
  const send = (value: string) => {
    const v = value.trim();
    if (!v) return;
    setChats((cs) => cs.map((c) => (c.id === chat.id ? { ...c, title: c.thread.length ? c.title : v.slice(0, 48), thread: [...c.thread, { who: "you", text: v }, { who: "ai", text: ASSISTANT_REPLY }] } : c)));
    setText("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title="Assistant"
        subtitle="Tell the assistant what to change, in your own words. Sample screens: nothing here is connected yet."
        actions={<>
          <Btn tone="secondary" className="lg:hidden" onClick={() => setSheet("history")}>{t("History")}</Btn>
          <Btn tone="secondary" onClick={() => setSheet("versions")}>{t("Versions")}</Btn>
        </>}
      />
      <div className="flex min-h-[26rem] flex-1 gap-3 overflow-hidden">
        <aside aria-label={t("History")} className="hidden w-64 shrink-0 rounded-2xl bg-surface p-3 shadow-[var(--shadow-soft)] lg:flex lg:flex-col">
          <History chats={chats} openId={chat.id} onOpen={open} onNew={newChat} />
        </aside>
        <section className="flex min-w-0 flex-1 flex-col rounded-2xl bg-surface shadow-[var(--shadow-soft)]">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {chat.thread.length === 0 ? (
              <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-3 text-center">
                <span aria-hidden className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-surface3 text-ink2"><Sparkles className="h-5 w-5" /></span>
                <p className="text-sm font-medium text-ink">{t("What should the agent do differently?")}</p>
                <div className="flex flex-wrap justify-center gap-2">{ASSISTANT_STARTERS.map((x) => <Btn key={x} tone="secondary" size="sm" onClick={() => send(x)}>{t(x)}</Btn>)}</div>
              </div>
            ) : chat.thread.map((m, i) => <Bubble key={i} m={m} onCompare={() => setDiff(true)} onRequest={sample} />)}
            <div ref={end} />
          </div>
          <form className="border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <div className="flex items-end gap-2">
              <Textarea
                rows={2}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }}
                placeholder={t("Write the change you want")}
                aria-label={t("Write the change you want")}
                className="min-h-11 flex-1 resize-none"
              />
              <Btn tone="primary" type="submit" disabled={!text.trim()} aria-label={t("Send")}><Send className="h-4 w-4" /></Btn>
            </div>
            <p className="mt-2 text-xs text-muted">{t("Enter sends, Shift+Enter adds a line. Changes become a draft you review first.")}</p>
          </form>
        </section>
      </div>

      {sheet === "history" && <Sheet title={t("History")} onClose={() => setSheet(null)}><History chats={chats} openId={chat.id} onOpen={open} onNew={newChat} /></Sheet>}
      {sheet === "versions" && (
        <Sheet title={t("Versions")} onClose={() => setSheet(null)}>
          <h2 className="mb-3 text-base font-semibold text-ink">{t("Versions")}</h2>
          <RowList>
            {VERSION_LIST.map((v) => (
              <li key={v.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-medium text-ink">{t(v.name)}{v.state === "live" && <Pill tone="good" dot size="sm">{t("Live")}</Pill>}{v.state === "draft" && <Pill tone="warn" size="sm">{t("Waiting")}</Pill>}</p>
                  <p className="truncate text-xs text-muted">{t(v.note)} · {t(v.when)}</p>
                </div>
                {v.state === "draft" && <Btn tone="secondary" onClick={() => { setSheet(null); setDiff(true); }}>{t("Compare")}</Btn>}
                {v.state === "old" && <Btn tone="ghost" onClick={sample}>{t("Restore")}</Btn>}
              </li>
            ))}
          </RowList>
        </Sheet>
      )}
      {diff && (
        <Sheet title={t("Compare")} onClose={() => setDiff(false)}>
          <h2 className="mb-3 text-base font-semibold text-ink">{t("Draft against live")}</h2>
          <p className="mb-2 text-xs text-muted">{t("Step")}: {t(DIFF_SAMPLE.step)}</p>
          <div className="space-y-3 text-sm">
            <div className="rounded-2xl bg-surface3 p-3"><p className="mb-1 text-xs font-semibold text-ink2">{t("Live")}</p><p className="text-ink">{t(DIFF_SAMPLE.before)}</p></div>
            <div className="rounded-2xl bg-surface3 p-3"><p className="mb-1 text-xs font-semibold text-ink2">{t("Draft")}</p><p className="text-ink">{t(DIFF_SAMPLE.after)}</p></div>
          </div>
          <div className="mt-4 flex gap-2"><Btn tone="secondary" onClick={sample}>{t("Go live")}</Btn><Btn tone="secondary" onClick={() => setDiff(false)}>{t("Close")}</Btn></div>
        </Sheet>
      )}
      {node}
    </div>
  );
}
