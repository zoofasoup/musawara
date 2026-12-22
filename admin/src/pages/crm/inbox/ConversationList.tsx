import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "../../../context/LangContext";
import { Avatar } from "./Avatar";
import { Segmented } from "../../../components/Segmented";
import { Input } from "@/components/ui/input";
import { useMemo } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plus, RefreshCw, Search, Settings2 } from "@/lib/icons";
import { Empty } from "../../../components/kit";
import { Skeleton } from "../../../components/ui";
import { convTitle, fmtListTime, fmtPhone, mediaLabel, tagList, type Conv, type SyncState } from "./util";

export type Filters = { q: string; tag: string; status: "all" | "unread" | "waiting" };
export const NO_TAG = "__none__";
export const NOT_CONTACT = "__not_contact__";
const TAG_MAX = 2;

function matches(c: Conv, f: Filters) {
  if (f.status === "unread" && !c.unread) return false;
  if (f.status === "waiting" && c.from_me) return false; // their message is the latest and we have not answered
  const tags = tagList(c);
  if (f.tag === NO_TAG && !(c.is_contact && !tags.length)) return false;
  if (f.tag === NOT_CONTACT && c.is_contact) return false;
  if (f.tag && f.tag !== NO_TAG && f.tag !== NOT_CONTACT && !tags.includes(f.tag)) return false;
  const q = f.q.trim().toLowerCase();
  return !q || `${c.name} ${c.phone} ${c.body}`.toLowerCase().includes(q);
}

function Chips({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  const sorted = [...tags].sort((a, b) => a.localeCompare(b));
  const rest = sorted.slice(TAG_MAX);
  return (
    <span className="flex shrink-0 gap-1">
      {sorted.slice(0, TAG_MAX).map((t) => (
        <span key={t} className="max-w-[5rem] truncate rounded-lg bg-surface3 px-2 text-xs text-ink2">
          {t}
        </span>
      ))}
      {rest.length > 0 && (
        <span title={rest.join(", ")} className="rounded-lg bg-surface3 px-2 text-xs text-ink2">
          +{rest.length}
        </span>
      )}
    </span>
  );
}

const STATUS: { v: Filters["status"]; label: string }[] = [
  { v: "all", label: "All" },
  { v: "unread", label: "Unread" },
  { v: "waiting", label: "Needs reply" },
];

export function ConversationList({
  convs,
  loading,
  activePhone,
  filters,
  setFilters,
  onOpen,
  sync,
  syncing,
  onSync,
  canSync,
  newChatOpen,
  toggleNewChat,
  newChat,
  setNewChat,
  onNewChat,
}: {
  convs: Conv[] | undefined;
  loading: boolean;
  activePhone: string | null;
  filters: Filters;
  setFilters: (f: Filters) => void;
  onOpen: (phone: string) => void;
  sync: SyncState | undefined;
  syncing: boolean;
  onSync: () => void;
  canSync: boolean;
  newChatOpen: boolean;
  toggleNewChat: () => void;
  newChat: string;
  setNewChat: (v: string) => void;
  onNewChat: () => void;
}) {
  const t = useT();
  const all = convs ?? [];
  const list = useMemo(() => all.filter((c) => matches(c, filters)), [all, filters]);
  const tagOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of all) for (const t of tagList(c)) counts.set(t, (counts.get(t) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [all]);
  const noTag = all.filter((c) => c.is_contact && !tagList(c).length).length;
  const notContact = all.filter((c) => !c.is_contact).length;
  const counts = { all: all.length, unread: all.filter((c) => c.unread).length, waiting: all.filter((c) => !c.from_me).length };
  const filtering = Boolean(filters.q || filters.tag || filters.status !== "all");
  const syncText = sync?.running
    ? t("Syncing {done} of {all} chats...").replace("{done}", String(sync.done)).replace("{all}", String(sync.chats))
    : sync?.finishedAt
      ? t("Last sync added {n} messages").replace("{n}", String(sync.added))
      : "";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 p-3 shadow-[0_8px_24px_-20px_rgba(24,24,24,0.25)]">
        <div className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">{t("Search conversations")}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              type="search"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              placeholder={t("Search name, number or message")}
              autoComplete="off"
              className="pl-9"
            />
          </label>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t("List options")}
              title={t("List options")}
              className="press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border2 bg-surface text-ink2 hover:text-ink md:h-8 md:w-8"
            >
              <Settings2 className={`h-4 w-4 ${sync?.running || syncing ? "animate-pulse" : ""}`} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-56">
              <DropdownMenuItem onClick={toggleNewChat} className="gap-2 py-2"><Plus className="h-4 w-4" />{t("New chat by number")}</DropdownMenuItem>
              <DropdownMenuItem onClick={onSync} disabled={!canSync || syncing || sync?.running} className="gap-2 py-2"><RefreshCw className="h-4 w-4" />{t("Sync history from WhatsApp")}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {newChatOpen && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              onNewChat();
            }}
          >
            <Input
              inputMode="tel"
              value={newChat}
              onChange={(e) => setNewChat(e.target.value)}
              placeholder={t("Phone number, e.g. 0812... or 62812...")}
              aria-label={t("Phone number")}
             
            />
            <button type="submit" disabled={!newChat.trim()} className="press min-h-11 md:min-h-8 shrink-0 rounded-2xl bg-[var(--accent)] text-[var(--on-accent)] shadow-[0_6px_16px_-6px_color-mix(in_srgb,var(--accent)_60%,transparent)] hover:brightness-105 px-4 text-xs font-semibold disabled:opacity-50">
              {t("Open")}
            </button>
          </form>
        )}
        <NativeSelect
          value={filters.tag}
          onChange={(e) => setFilters({ ...filters, tag: e.target.value })}
          aria-label={t("Filter by tag")}
          className="w-full"
        >
          <option value="">{t("All tags")} ({all.length})</option>
          {tagOptions.map(([t, n]) => (
            <option key={t} value={t}>
              {t} ({n})
            </option>
          ))}
          {noTag > 0 && <option value={NO_TAG}>{t("Contacts without a tag")} ({noTag})</option>}
          {notContact > 0 && <option value={NOT_CONTACT}>{t("Not in contacts")} ({notContact})</option>}
        </NativeSelect>
        <Segmented fill label="Status" value={filters.status} onChange={(v) => setFilters({ ...filters, status: v })} options={STATUS.map((s) => ({ value: s.v, label: s.label, badge: counts[s.v] }))} />
        {(syncText || filtering) && (
          <p className="text-xs text-muted" aria-live="polite">
            {filtering && t("{n} of {all} conversations").replace("{n}", String(list.length)).replace("{all}", String(all.length))}
            {filtering && syncText && " · "}
            {syncText}
          </p>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          <div className="space-y-3 p-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : !all.length ? (
          <div className="p-3">
            <Empty icon="mail" title="No conversations yet" hint="Messages are recorded from the moment the gateway connected. Use the sync button to pull earlier chats from WhatsApp." />
          </div>
        ) : !list.length ? (
          <div className="p-6 text-center text-xs text-muted">
            {t("No conversation matches.")}{" "}
            <button type="button" className="min-h-11 md:min-h-8 font-medium text-musawara-ink underline" onClick={() => setFilters({ q: "", tag: "", status: "all" })}>
              {t("Clear filters")}
            </button>
          </div>
        ) : (
          <ul>
            {list.map((c) => (
              <li key={c.phone}>
                <button
                  type="button"
                  onClick={() => onOpen(c.phone)}
                  aria-current={c.phone === activePhone ? "true" : undefined}
                  className={`flex min-h-14 w-full items-start gap-3 border-b border-border/60 px-3 py-2 text-left hover:bg-surface2/70 ${c.phone === activePhone ? "bg-[color-mix(in_srgb,var(--accent)_8%,var(--color-surface))]" : ""}`}
                >
                  <Avatar phone={c.phone} name={c.name} size={40} />
                  <span className="block min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={`min-w-0 truncate text-sm ${c.unread ? "font-bold text-ink" : "font-medium text-ink"}`}>{convTitle(c)}</span>
                    <Chips tags={tagList(c)} />
                    <span className="ml-auto shrink-0 text-xs text-muted">{t(fmtListTime(c.ts))}</span>
                  </span>
                  {c.name && <span className="block truncate text-xs text-muted">{fmtPhone(c.phone)}</span>}
                  <span className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-xs text-ink2">
                      {c.from_me ? `${t("You")}: ` : ""}
                      {c.body || t(mediaLabel(c.media_type))}
                    </span>
                    {c.unread > 0 && (
                      <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-xs font-medium text-primary-foreground" aria-label={`${c.unread} ${t("unread")}`}>
                        {c.unread}
                      </span>
                    )}
                  </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
