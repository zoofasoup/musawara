// One planning card, Notion style: title, properties (saved one by one as you change them), brief, links, discussion.
// Used by the peek (CardPeek) and the full page (CardPage), so both always show the same thing.
import { useLang, useT } from "../../context/LangContext";
import { Icon } from "../../components/icons";
import { dueLabel } from "../../lib/dueLabel";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useNavigate } from "react-router-dom";
import { Btn, ConfirmBtn, useIsPhone } from "../../components/kit";
import { FormField } from "../../components/FormField";
import { CardSkeleton, ErrorState } from "../../components/ui";
import { api, useApi } from "../../lib/api";
import { todayJakarta } from "../../lib/dates";
import { actionsFor, FORMATS, PILLARS, PLATFORMS, POST_STATUS, PROGRESS } from "../../../worker/lib/planning";
import { formatFromKind } from "../../../worker/lib/notion";

export type CardDetail = {
  id: number; client_id: number; client_name: string; title: string; brief: string; kind: string; format: string; progress: string;
  planned_date: string | null; posted_date: string | null; owner_user_id: number | null; pillar: string; campaign: string; platforms: string;
  reference_url: string; final_url: string; thumbnail_url: string; post_id: number | null; post_status: string | null;
  project_id: number | null; source_notion_id: string | null; updated_at: string;
};
export type CardAnswer = { card: CardDetail; owners: { id: number; name: string }[] };
type Notify = (message: string, kind?: "ok" | "err") => void;

// Saves run one after another per card: the server rewrites the whole row, so two at once could undo each other.
const queues = new Map<number, Promise<unknown>>();
/** Resolves when everything typed into this card so far has been sent. */
export const pendingSave = (id: number) => queues.get(id) ?? Promise.resolve();

export const useCard = (id: number) => useApi<CardAnswer>(`/admin/plan/cards/${id}`);

export function CardEditor({ data, onChanged, onDeleted, notify }: { data: CardAnswer; onChanged: () => void; onDeleted: () => void; notify: Notify }) {
  const { card, owners } = data;
  const [edits, setEdits] = useState<Partial<CardDetail>>({});
  const [saving, setSaving] = useState<"" | "Saving…" | "Saved">("");
  const v = { ...card, ...edits };

  const send = (request: () => Promise<unknown>) => {
    const next = pendingSave(card.id).then(async () => {
      setSaving("Saving…");
      try {
        await request();
        setSaving("Saved");
        onChanged();
        return true;
      } catch (e: any) {
        setSaving("");
        notify(e.message || "Could not save", "err");
        return false;
      }
    });
    queues.set(card.id, next);
    return next;
  };
  const save = async (patch: Partial<CardDetail>) => {
    setEdits((old) => ({ ...old, ...patch }));
    const ok = await send(() => api(`/admin/plan/cards/${card.id}`, { method: "PATCH", body: patch }));
    if (!ok) setEdits((old) => {
      const next = { ...old };
      for (const key of Object.keys(patch)) delete next[key as keyof CardDetail];
      return next;
    });
    return ok;
  };

  // The project has its own route, so changing it does not mark the card as edited for Notion.
  const navigate = useNavigate();
  const projects = useApi<{ projects: { id: number; client_id: number; title: string }[] }>("/admin/plan/projects/options");
  const setProject = (id: number | null) => {
    const before = v.project_id;
    setEdits((old) => ({ ...old, project_id: id }));
    void send(() => id
      ? api(`/admin/plan/projects/${id}/link`, { body: { cards: [card.id] } })
      : api(`/admin/plan/projects/${before}/unlink`, { body: { cards: [card.id] } }),
    ).then((ok) => { if (!ok) setEdits((old) => ({ ...old, project_id: before })); });
  };
  const linkable = useApi<{ posts: { id: number; status: string; kind: string; caption: string }[] }>(`/admin/plan/linkable-posts?client_id=${card.client_id}`);

  const platforms = v.platforms.split(",").map((p) => p.trim()).filter(Boolean);
  const platformOptions = [...PLATFORMS, ...platforms.filter((p) => !(PLATFORMS as readonly string[]).includes(p))];
  const togglePlatform = (name: string) =>
    save({ platforms: (platforms.includes(name) ? platforms.filter((p) => p !== name) : [...platforms, name]).join(", ") });
  const t = useT();
  const { lang } = useLang();
  const due = dueLabel(v.planned_date, v.progress, todayJakarta(), lang);
  const hasLinks = !!(v.reference_url || v.final_url || v.thumbnail_url || v.post_id);

  return (
    <div className="min-w-0">
      <p className="text-xs text-muted">{card.client_name}<span aria-live="polite">{saving ? ` · ${saving}` : ""}</span></p>
      <TextProp label="Title" title className="mt-1" value={v.title} maxLength={200} required onSave={(title) => save({ title })} />

      {/* the three that matter most sit right under the title, label above value, like Notion's pinned properties */}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Pinned label="Progress"><Choice label="Progress" value={v.progress} options={PROGRESS} onChange={(progress) => save({ progress })} /></Pinned>
        <Pinned label="Target post">
          <TextProp label="Target post" type="date" value={v.planned_date ?? ""} onSave={(d) => save({ planned_date: d || null })} />
          {due && <p className={`mt-1 flex items-center gap-1 text-xs ${due.late ? "font-medium text-warn" : "text-muted"}`}>{due.late && <Icon name="alert" className="h-3 w-3" />}{due.text}</p>}
        </Pinned>
        <Pinned label="PIC">
          <NativeSelect aria-label="PIC" className="w-full" value={v.owner_user_id ?? ""} onChange={(e) => save({ owner_user_id: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Empty</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </NativeSelect>
        </Pinned>
      </div>

      <Group title="Actions">
        <div className="flex flex-wrap gap-2">
          {actionsFor(v.progress).map((a, i) => (
            <Btn key={a.label} size="sm" tone={i === 0 && !a.back ? "primary" : "secondary"} onClick={() => void save({ progress: a.to })}>{t(a.label)}</Btn>
          ))}
          <Btn size="sm" onClick={() => navigate(`/c/${card.client_id}/approvals?new=1&title=${encodeURIComponent(card.title)}${card.post_id ? `&post=${card.post_id}` : ""}`)}>{t("Request approval")}</Btn>
        </div>
      </Group>

      <Group title="Details">
        <Row label="Project">
          <NativeSelect aria-label="Project" className="w-full" value={v.project_id ?? ""} onChange={(e) => setProject(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Empty</option>{projects.data?.projects.filter((p) => p.client_id === card.client_id).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </NativeSelect>
        </Row>
        <Row label="Format"><Choice label="Format" value={v.format || formatFromKind(v.kind)} options={FORMATS} onChange={(format) => save({ format })} /></Row>
        <Row label="Pillar"><Choice label="Pillar" value={v.pillar} options={PILLARS} empty onChange={(pillar) => save({ pillar })} /></Row>
        <Row label="Platform">
          <div role="group" aria-label="Platform" className="flex flex-wrap gap-1">
            {platformOptions.map((p) => {
              const on = platforms.includes(p);
              return <Btn key={p} size="sm" tone={on ? "secondary" : "ghost"} icon={on ? "check" : undefined} aria-pressed={on} onClick={() => togglePlatform(p)}>{p}</Btn>;
            })}
          </div>
        </Row>
        <Row label="Campaign"><TextProp label="Campaign" value={v.campaign} placeholder="Empty" onSave={(campaign) => save({ campaign })} /></Row>
      </Group>

      <Group title="Files and links" defaultOpen={hasLinks}>
        <Row label="Reference"><LinkProp label="Reference" value={v.reference_url} onSave={(reference_url) => save({ reference_url })} /></Row>
        <Row label="Final"><LinkProp label="Final" value={v.final_url} onSave={(final_url) => save({ final_url })} /></Row>
        <Row label="Thumbnail"><LinkProp label="Thumbnail" value={v.thumbnail_url} onSave={(thumbnail_url) => save({ thumbnail_url })} /></Row>
        <Row label="Posted date"><TextProp label="Posted date" type="date" value={v.posted_date ?? ""} onSave={(d) => save({ posted_date: d || null })} /></Row>
        <Row label="Publish post">
          <NativeSelect aria-label="Linked Publish post" className="w-full" value={v.post_id ?? ""} onChange={(e) => save({ post_id: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Empty</option>
            {card.post_id != null && <option value={card.post_id}>Post #{card.post_id} ({POST_STATUS[card.post_status ?? "draft"]?.label})</option>}
            {(linkable.data?.posts ?? []).filter((p) => p.id !== card.post_id).map((p) => <option key={p.id} value={p.id}>#{p.id} {POST_STATUS[p.status]?.label}: {p.caption || p.kind}</option>)}
          </NativeSelect>
        </Row>
      </Group>

      <div className="mt-4 border-t border-border pt-4">
        <FormField label="Brief"><TextProp label="Brief" multiline value={v.brief} maxLength={20000} placeholder="Write the brief, script or notes here" onSave={(brief) => save({ brief })} /></FormField>
      </div>

      <Conversation id={card.id} notify={notify} />

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-4">
        {card.source_notion_id && <a className="inline-flex min-h-11 md:min-h-8 items-center text-sm text-musawara-ink underline" href={`https://www.notion.so/${card.source_notion_id}`} target="_blank" rel="noopener noreferrer">Open original in Notion ↗</a>}
        <ConfirmBtn label="Delete card" onConfirm={() => void send(() => api(`/admin/plan/cards/${card.id}`, { method: "DELETE" })).then((ok) => { if (ok) { notify("Card deleted"); onDeleted(); } })} />
      </div>
    </div>
  );
}

/** A property pinned under the title: its name above, its value below. */
function Pinned({ label, children }: { label: string; children: ReactNode }) {
  const t = useT();
  return <div className="min-w-0"><span className="mb-1 block text-xs text-muted">{t(label)}</span>{children}</div>;
}

/** A group of properties that folds away, like Notion's property groups. */
function Group({ title, defaultOpen = true, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  const t = useT();
  return (
    <details open={defaultOpen} className="group mt-4 border-t border-border pt-2">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1 text-sm font-medium text-ink2 hover:text-ink [&::-webkit-details-marker]:hidden">
        <Icon name="chevronDown" className="h-3.5 w-3.5 -rotate-90 transition-transform group-open:rotate-0" />{t(title)}
      </summary>
      <div className="mt-2 space-y-1">{children}</div>
    </details>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  const phone = useIsPhone();
  return (
    <div className={phone ? "space-y-1" : "grid grid-cols-[8rem_minmax(0,1fr)] items-start gap-2"}>
      <span className={`text-sm text-muted ${phone ? "block" : "pt-2"}`}>{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** A select that keeps a stored value which is not in the list (older cards had free text). */
function Choice({ label, value, options, empty, onChange }: { label: string; value: string; options: readonly string[]; empty?: boolean; onChange: (v: string) => void }) {
  return (
    <NativeSelect aria-label={label} className="w-full" value={value} onChange={(e) => onChange(e.target.value)}>
      {empty && <option value="">Empty</option>}
      {value && !options.includes(value) && <option value={value}>{value}</option>}
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </NativeSelect>
  );
}

/** Typed values save when you leave the field, press Enter, or close the card. */
function TextProp({ label, value, onSave, multiline, title, type, required, placeholder, maxLength, className = "" }: {
  label: string; value: string; onSave: (v: string) => Promise<boolean>; multiline?: boolean; title?: boolean; type?: "date" | "url"; required?: boolean; placeholder?: string; maxLength?: number; className?: string;
}) {
  const [draft, setDraft] = useState(value);
  const saved = useRef(value);
  const latest = useRef({ draft, onSave });
  latest.current = { draft, onSave };
  // A newer value from the server replaces the field, unless you are in the middle of changing it.
  useEffect(() => {
    if (latest.current.draft === saved.current) setDraft(value);
    saved.current = value;
  }, [value]);
  const commit = () => {
    const { draft: next, onSave: send } = latest.current;
    if (next === saved.current) return;
    if (required && !next.trim()) return setDraft(saved.current);
    const before = saved.current;
    saved.current = next;
    void send(next).then((ok) => { if (!ok) saved.current = before; });
  };
  // Closing with Esc removes the field without a blur.
  useEffect(() => () => commit(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const shared = { "aria-label": label, value: draft, placeholder, maxLength, onBlur: commit };
  if (multiline) return <Textarea {...shared} className={`min-h-40 w-full ${className}`} onChange={(e) => setDraft(e.target.value)} />;
  // The card title reads as plain big text until you point at it: the one place the field look is overridden on purpose.
  const look = title ? "!h-auto !rounded-lg !border-transparent !bg-transparent !px-2 !py-1 !text-2xl !font-semibold !shadow-none -mx-2 hover:!bg-surface2/70 focus:!bg-surface2/70" : "";
  return <Input {...shared} type={type} className={`w-full ${look} ${className}`} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") commit(); }} />;
}

function LinkProp({ label, value, onSave }: { label: string; value: string; onSave: (v: string) => Promise<boolean> }) {
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1"><TextProp label={label} type="url" value={value} placeholder="Empty" onSave={onSave} /></div>
      {/^https?:\/\//i.test(value) && <a className="inline-flex min-h-11 md:min-h-8 shrink-0 items-center text-sm text-musawara-ink underline" href={value} target="_blank" rel="noopener noreferrer" aria-label={`Open ${label}`}>Open ↗</a>}
    </div>
  );
}

function Conversation({ id, notify }: { id: number; notify: Notify }) {
  const t = useT();
  const details = useApi<{ comments: { id: number; author_name: string; body: string; created_at: string }[]; links: { id: number; title: string; url: string }[] }>(`/admin/plan/cards/${id}/details`);
  const [comment, setComment] = useState("");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  async function add(path: string, body: object, reset: () => void) {
    setBusy(true);
    try { await api(`/admin/plan/cards/${id}/${path}`, { body }); reset(); details.reload(); }
    catch (e: any) { notify(e.message || "Could not save", "err"); }
    finally { setBusy(false); }
  }
  if (details.loading && !details.data) return <div className="mt-6"><CardSkeleton lines={2} /></div>;
  if (details.error) return <div className="mt-6"><ErrorState message={details.error} onRetry={details.reload} /></div>;
  const links = details.data?.links ?? [];
  const comments = details.data?.comments ?? [];
  return (
    <section className="mt-6 space-y-3 border-t border-border pt-4" aria-label={t("Discussion and links")}>
      <h3 className="text-base font-semibold text-ink">{t("Links")}</h3>
      {links.length > 0 && <ul className="space-y-2">{links.map((l) => <li key={l.id}><a className="break-all text-sm text-musawara-ink underline" href={l.url} target="_blank" rel="noopener noreferrer">{l.title} ↗</a></li>)}</ul>}
      {adding ? (
        <div className="space-y-2">
          <Input className="w-full" aria-label={t("Link title")} placeholder={t("Link title")} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          <Input className="w-full" aria-label="Link URL" placeholder="https://…" type="url" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Btn onClick={() => add("links", { title, url }, () => { setTitle(""); setUrl(""); setAdding(false); })} disabled={busy || !title.trim() || !url.trim()}>{t("Save link")}</Btn>
        </div>
      ) : <Btn tone="ghost" size="sm" icon="plus" onClick={() => setAdding(true)}>{t("Add link")}</Btn>}
      <h3 className="pt-2 text-base font-semibold text-ink">{t("Discussion")}</h3>
      {comments.length ? <ul className="space-y-3">{comments.map((c) => <li key={c.id} className="rounded-2xl bg-surface2 p-3"><p className="text-xs text-muted">{c.author_name} · {c.created_at} UTC</p><p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.body}</p></li>)}</ul> : <p className="text-xs text-muted">{t("No comments yet.")}</p>}
      <Textarea className="w-full" aria-label={t("Add comment")} placeholder={t("Add a comment")} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={5000} />
      <Btn onClick={() => add("comments", { body: comment }, () => setComment(""))} disabled={busy || !comment.trim()}>{t("Add comment")}</Btn>
    </section>
  );
}
