// AI assistant: a chat for changing the agent in plain words, laid out like a chatbot. A side panel (folds away) holds new chat, search, the
// assistant's tools and the history of chats; the middle is a greeting and one box to write in, or the open chat. Chats are stored per number
// (api.ts). The assistant's reply is a fixed line until the brain exists; Versions, Library, Routines, Plugins and Projects are sample screens.
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Braces, ChevronDownIcon, Clock3, FileText, Pencil, Plus, Search, Send, Sparkles } from "@/lib/icons";
import { Btn, Empty, Pill, RowList, Sheet, useNotify } from "../../../components/kit";
import { CardSkeleton } from "../../../components/ui";
import { useT } from "../../../context/LangContext";
import { useApi } from "../../../lib/api";
import { useAiAgent, type AiChatMessage, type AiChatRow } from "./api";
import { ASSISTANT_STARTERS, DIFF_SAMPLE, VERSION_LIST } from "./aiSample";

type Chat = { id: number; title: string; when: string };

/** The side panel: the way into a new chat, search, the assistant's tools and every earlier chat. Used beside the chat and, on a narrow screen, in a sheet. */
function SidePanel({ chats, openId, onOpen, onNew, onSample, onFold }: { chats: Chat[]; openId: number; onOpen: (id: number) => void; onNew: () => void; onSample: () => void; onFold?: () => void }) {
  const t = useT();
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState("");
  const [projects, setProjects] = useState(true);
  const shown = chats.filter((c) => !q.trim() || c.title.toLowerCase().includes(q.trim().toLowerCase()));
  const nav = "h-9 w-full justify-start gap-2 px-2 text-sm font-normal";
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <div className="mb-1 flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-2 text-sm font-semibold text-ink"><Sparkles className="h-4 w-4 text-ink2" aria-hidden />{t("Assistant")}</span>
        {onFold && <Btn tone="ghost" size="sm" aria-label={t("Hide history")} onClick={onFold}><PanelIcon /></Btn>}
      </div>
      <Btn tone="ghost" className={nav} onClick={onNew}><Pencil className="h-4 w-4 text-ink2" />{t("New chat")}</Btn>
      <Btn tone="ghost" className={nav} aria-pressed={searching} onClick={() => { setSearching((v) => !v); setQ(""); }}><Search className="h-4 w-4 text-ink2" />{t("Search")}</Btn>
      {searching && <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search chats")} aria-label={t("Search chats")} className="mx-1 w-auto" />}
      <div className="mt-2 space-y-0.5">
        <Btn tone="ghost" className={nav} onClick={onSample}><FileText className="h-4 w-4 text-ink2" />{t("Library")}</Btn>
        <Btn tone="ghost" className={nav} onClick={onSample}><Clock3 className="h-4 w-4 text-ink2" />{t("Routines")}</Btn>
        <Btn tone="ghost" className={nav} onClick={onSample}><Braces className="h-4 w-4 text-ink2" />{t("Plugins")}</Btn>
      </div>
      <Btn tone="ghost" className="mt-2 h-8 w-full justify-between px-2 text-xs font-medium text-muted" aria-expanded={projects} onClick={() => setProjects((v) => !v)}>
        {t("Projects")}<ChevronDownIcon className={`h-4 w-4 transition-transform ${projects ? "" : "-rotate-90"}`} />
      </Btn>
      {projects && <Btn tone="ghost" className={nav} onClick={onSample}><Plus className="h-4 w-4 text-ink2" />{t("New project")}</Btn>}
      <p className="mt-2 px-2 text-xs font-medium text-muted">{t("Chats")}</p>
      <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
        {shown.map((c) => (
          <li key={c.id}>
            <Btn tone="ghost" onClick={() => onOpen(c.id)} aria-pressed={c.id === openId} className={`h-9 w-full justify-between gap-2 px-2 text-sm font-normal ${c.id === openId ? "bg-surface3" : ""}`}>
              <span className="min-w-0 flex-1 truncate text-left">{t(c.title)}</span>
              <span className="shrink-0 text-xs text-muted">{c.when}</span>
            </Btn>
          </li>
        ))}
        {shown.length === 0 && <li className="px-2 py-2 text-xs text-muted">{t(chats.length ? "No chat matches." : "No chats yet.")}</li>}
      </ul>
    </div>
  );
}

/** The fold-away icon: a window with a side panel. */
const PanelIcon = () => (
  <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><rect x="2" y="3" width="12" height="10" rx="2" /><path d="M6 3v10" /></svg>
);

function Bubble({ m }: { m: AiChatMessage }) {
  const t = useT();
  if (m.who === "you") return <p className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl bg-surface3 px-4 py-2 text-sm text-ink">{m.body}</p>;
  return (
    <div className="flex max-w-[92%] items-start gap-3">
      <span aria-hidden className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface3 text-ink2"><Sparkles className="h-4 w-4" /></span>
      <p className="min-w-0 text-sm text-ink">{t(m.body)}</p>
    </div>
  );
}

export function AiAssistant() {
  const t = useT();
  const { notify, node } = useNotify();
  const agent = useAiAgent();
  const list = useApi<{ chats: AiChatRow[] }>(agent.account ? `/ai/chats?account=${agent.account}` : null, { key: String(agent.account) });
  const [picked, setPicked] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [diff, setDiff] = useState(false);
  const [sheet, setSheet] = useState<"history" | "versions" | null>(null);
  const [deep, setDeep] = useState(false);
  const [navOpen, setNavOpen] = useState(() => { try { return localStorage.getItem("ai.assistant.nav") !== "closed"; } catch { return true; } });
  const setNav = (v: boolean) => { setNavOpen(v); try { localStorage.setItem("ai.assistant.nav", v ? "open" : "closed"); } catch { /* ignore */ } };
  const end = useRef<HTMLDivElement>(null);
  const chats: Chat[] = (list.data?.chats ?? []).map((c) => ({ id: c.id, title: c.title, when: c.created_at.slice(0, 10) }));
  const openId = picked ?? chats[0]?.id ?? null;
  const thread = useApi<{ id: number; title: string; messages: AiChatMessage[] }>(openId && agent.account ? `/ai/chats/${openId}?account=${agent.account}` : null, { key: `${agent.account}:${openId}` });
  const messages = thread.data?.messages ?? [];
  const sample = () => notify(t("Sample screen: nothing is connected yet."));
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages.length, openId]);

  const open = (id: number) => { setPicked(id); setSheet(null); };
  const newChat = async () => {
    try {
      const { id } = await agent.call<{ id: number }>("POST", "/chats", {});
      list.reload();
      open(id);
    } catch (e: any) { notify(e.message); }
  };
  const send = async (value: string) => {
    const v = value.trim();
    if (!v || busy) return;
    setBusy(true);
    try {
      let id = openId;
      if (id === null) id = (await agent.call<{ id: number }>("POST", "/chats", {})).id;
      await agent.call("POST", `/chats/${id}/messages`, { text: v });
      setPicked(id);
      setText("");
      list.reload();
      thread.reload();
    } catch (e: any) { notify(e.message); } finally { setBusy(false); }
  };

  if (!agent.account || (list.loading && !list.data)) return <CardSkeleton lines={4} />;
  if (list.error) return <Empty icon="info" title="Could not load the chats" hint={list.error} compact />;

  const composer = (
    <form className="w-full max-w-2xl rounded-3xl border border-border2 bg-surface p-3 shadow-[var(--shadow-soft)]" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
      <Textarea
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(text); } }}
        placeholder={t("Ask the assistant to change the agent, write a report or analyze chats...")}
        aria-label={t("Write the change you want")}
        className="min-h-11 resize-none border-0 bg-transparent px-1 shadow-none focus:ring-0"
      />
      <div className="mt-1 flex items-center gap-2">
        <Btn tone="ghost" size="sm" aria-label={t("Add a file")} onClick={sample}><Plus className="h-4 w-4" /></Btn>
        <Btn tone="secondary" size="sm" aria-pressed={deep} onClick={() => setDeep((v) => !v)}>{t("Deep")}</Btn>
        <span className="ml-auto" />
        <Btn tone="primary" type="submit" disabled={!text.trim() || busy} aria-label={t("Send")}><Send className="h-4 w-4" /></Btn>
      </div>
    </form>
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <h1 className="sr-only">{t("Assistant")}</h1>
      <div className="flex min-h-[28rem] flex-1 overflow-hidden rounded-2xl bg-surface shadow-[var(--shadow-soft)]">
        {navOpen && (
          <aside aria-label={t("History")} className="hidden w-64 shrink-0 flex-col border-r border-border bg-surface2/40 p-3 lg:flex">
            <SidePanel chats={chats} openId={openId ?? 0} onOpen={open} onNew={() => void newChat()} onSample={sample} onFold={() => setNav(false)} />
          </aside>
        )}
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 p-3">
            <Btn tone="ghost" size="sm" aria-label={t("Show history")} className={navOpen ? "lg:invisible" : ""} onClick={() => { setNav(true); setSheet("history"); }}><PanelIcon /></Btn>
            <Btn tone="secondary" size="sm" onClick={() => setSheet("versions")}>{t("Versions")}</Btn>
          </div>
          {messages.length === 0 ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 px-4 pb-16">
              <span aria-hidden className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-surface3 text-ink2"><Sparkles className="h-7 w-7" /></span>
              <h2 className="text-center text-xl font-semibold text-ink">{t("Hello, what do we want to change today?")}</h2>
              {composer}
              <div className="flex max-w-2xl flex-wrap justify-center gap-2">{ASSISTANT_STARTERS.map((x) => <Btn key={x} tone="secondary" size="sm" onClick={() => void send(x)}>{t(x)}</Btn>)}</div>
            </div>
          ) : (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto"><div className="mx-auto w-full max-w-2xl space-y-4 px-4 pb-4">{messages.map((m) => <Bubble key={m.id} m={m} />)}<div ref={end} /></div></div>
              <div className="flex justify-center px-4 pb-4">{composer}</div>
            </>
          )}
        </section>
      </div>

      {sheet === "history" && (
        <Sheet title={t("History")} onClose={() => setSheet(null)}>
          <div className="lg:hidden"><SidePanel chats={chats} openId={openId ?? 0} onOpen={open} onNew={() => void newChat()} onSample={sample} /></div>
        </Sheet>
      )}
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
