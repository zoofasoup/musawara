// Brand knowledge: what the agency knows about a client's brand, laid out to be read at a glance.
// Top: how complete it is and "Copy for AI". Then an at-a-glance card (the promise, the palette, the fonts), then every
// section with its own picture: colour swatches, font specimens, use/avoid chips, product cards with price tables,
// numbered pillars and a checklist of rules. A table of contents follows you on wide screens. Writers still type plain
// text (lib/brandParse.ts reads it); the team edits a section in place, clients only read filled sections.

import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useEffect, useMemo, useState } from "react";
import { api, useApi } from "../lib/api";
import { useCan } from "../lib/can";
import { TONE } from "../lib/tone";
import { useT } from "../context/LangContext";
import { CardSkeleton, ErrorState } from "../components/ui";
import { Bento, Btn, CopyBtn, Empty, Pill, RowList } from "../components/kit";
import { Icon, type IconName } from "../components/icons";
import { blocks, firstSentence, fonts, inkOn, swatches, vocabulary, type Block, type Item, type Price, type Swatch } from "../lib/brandParse";

type Section = { key: string; label: string; hint: string; body: string; updated_at: string | null; updated_by: string | null };
type Link = { id: number; label: string; url: string };
type Brand = { sections: Section[]; links: Link[]; markdown: string };

const ICON: Record<string, IconName> = {
  overview: "home", audience: "users", positioning: "chart", voice: "mail", vocabulary: "check",
  visual: "image", products: "tag", pillars: "board", rules: "shield", competitors: "building",
};
const anchor = (key: string) => `bk-${key}`;
const isDraft = (s: Section) => /draf|draft/i.test(s.updated_by ?? "");
const HAS_HEX = /#[0-9a-fA-F]{6}\b/;
const FONT_LINE = /^\s*(?:[-•*]\s*)?(fonts?|typefaces?|tipografi|huruf)\s*:/i;

// ---------- small pieces ----------

function Chips({ items, tone = "neutral" }: { items: string[]; tone?: "neutral" | "good" | "crit" | "accent" }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((c) => <li key={c} className={`rounded-lg px-2.5 py-1 text-xs font-medium ${TONE[tone].soft}`}>{c}</li>)}
    </ul>
  );
}

function PriceTable({ rows }: { rows: Price[] }) {
  return (
    <div className="mt-1.5 overflow-hidden rounded-xl bg-surface ring-1 ring-hair">
      {rows.map((r, i) => (
        <div key={i} className="flex items-baseline justify-between gap-3 border-b border-hair px-3 py-1.5 text-sm last:border-0">
          <span className="min-w-0 text-ink2">{r.label}</span>
          <span className="tnum shrink-0 font-semibold text-ink">{r.amount}</span>
        </div>
      ))}
    </div>
  );
}

function ItemBody({ it }: { it: Item }) {
  if (it.prices || it.chips)
    return (
      <>
        {it.label && <p className="text-ink">{it.label}</p>}
        {it.prices ? <PriceTable rows={it.prices} /> : <div className="mt-1.5"><Chips items={it.chips!} /></div>}
      </>
    );
  return (
    <>
      {it.label && <span className="font-medium text-ink">{it.label}: </span>}
      <span>{it.text}</span>
    </>
  );
}

/** Generic text: paragraphs, labelled lines, lists and groups. `numbered` draws lists as numbered tiles (content pillars). */
function Blocks({ list, numbered = false }: { list: Block[]; numbered?: boolean }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-ink2">
      {list.map((b, i) => {
        if (b.type === "p") return <p key={i}>{b.text}</p>;
        if (b.type === "kv")
          return (
            <div key={i}>
              <p className="mb-1 text-xs font-medium text-muted">{b.label}</p>
              {b.prices ? <PriceTable rows={b.prices} /> : b.chips ? <Chips items={b.chips} /> : <p className="text-ink">{b.text}</p>}
            </div>
          );
        if (b.type === "group")
          return (
            <div key={i} className="rounded-2xl bg-surface2 p-4">
              <h4 className="mb-2 text-sm font-semibold text-ink">{b.title}</h4>
              <ul className="space-y-1.5">
                {b.items.map((it, j) => (
                  <li key={j} className="flex gap-2">
                    <span aria-hidden className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-muted" />
                    <div className="min-w-0 flex-1"><ItemBody it={it} /></div>
                  </li>
                ))}
              </ul>
            </div>
          );
        if (numbered)
          return (
            <ol key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {b.items.map((it, j) => (
                <li key={j} className="flex gap-3 rounded-2xl bg-surface2 p-3">
                  <span className="tnum inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface text-xs font-semibold text-musawara-ink shadow-[var(--shadow-soft)]">{j + 1}</span>
                  <div className="min-w-0 flex-1 pt-0.5"><ItemBody it={it} /></div>
                </li>
              ))}
            </ol>
          );
        const Tag = b.ordered ? "ol" : "ul";
        return (
          <Tag key={i} className="space-y-1.5">
            {b.items.map((it, j) => (
              <li key={j} className="flex gap-2.5">
                {b.ordered ? <span className="tnum w-4 shrink-0 text-right text-xs font-semibold leading-6 text-muted">{j + 1}.</span> : <span aria-hidden className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-muted" />}
                <div className="min-w-0 flex-1"><ItemBody it={it} /></div>
              </li>
            ))}
          </Tag>
        );
      })}
    </div>
  );
}

function SwatchGrid({ list }: { list: Swatch[] }) {
  const t = useT();
  const [copied, setCopied] = useState<string>();
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
      {list.map((s) => (
        <li key={s.hex}>
          <button
            type="button"
            title={t("Copy hex")}
            onClick={async () => {
              try { await navigator.clipboard.writeText(s.hex); setCopied(s.hex); setTimeout(() => setCopied(undefined), 1200); } catch { /* clipboard blocked */ }
            }}
            className="press group block w-full overflow-hidden rounded-2xl bg-surface text-left shadow-[var(--shadow-soft)] ring-1 ring-hair"
          >
            <span className={`flex h-16 items-end p-2 text-[11px] font-semibold ${inkOn(s.hex) === "dark" ? "text-ink" : "text-white"}`} style={{ background: s.hex }}>
              <span className={`transition-opacity group-hover:opacity-100 ${copied === s.hex ? "opacity-100" : "opacity-0"}`}>{copied === s.hex ? t("Copied") : t("Copy")}</span>
            </span>
            <span className="block px-2.5 py-2">
              <span className="block truncate text-xs font-medium text-ink">{s.label}</span>
              <span className="tnum block truncate text-[11px] text-muted">{s.hex}{s.note ? ` · ${s.note}` : ""}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** One stripe of every brand colour; the first ones listed (usually the main colours) get the most room. */
function PaletteStrip({ list }: { list: Swatch[] }) {
  return (
    <div className="flex h-12 overflow-hidden rounded-xl ring-1 ring-hair">
      {list.map((s, i) => <span key={s.hex} title={`${s.label} ${s.hex}`} className="h-full" style={{ background: s.hex, flexGrow: Math.max(1, 4 - i) }} />)}
    </div>
  );
}

const Label = ({ children }: { children: string }) => {
  const t = useT();
  return <p className="mb-2 text-xs font-medium text-muted">{t(children)}</p>;
};

// ---------- each section's picture ----------

function SectionView({ s }: { s: Section }) {
  const t = useT();
  if (s.key === "visual") {
    const sw = swatches(s.body);
    const fs = fonts(s.body);
    const rest = s.body.split("\n").filter((l) => !HAS_HEX.test(l) && !(fs.length && FONT_LINE.test(l))).join("\n");
    return (
      <div className="space-y-5">
        {sw.length > 0 && <div><Label>Colours</Label><SwatchGrid list={sw} /></div>}
        {fs.length > 0 && (
          <div>
            <Label>Fonts</Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {fs.map((f) => (
                <div key={f.name} className="rounded-2xl bg-surface2 p-4">
                  <p className="font-display text-3xl leading-none text-ink">Aa</p>
                  <p className="mt-3 text-sm font-semibold text-ink">{f.name}</p>
                  {f.use && <p className="text-xs text-muted">{f.use}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
        {rest.trim() && <div><Label>Notes</Label><Blocks list={blocks(rest)} /></div>}
      </div>
    );
  }
  if (s.key === "vocabulary") {
    const v = vocabulary(s.body);
    return (
      <div className="space-y-4">
        {(v.use.length > 0 || v.avoid.length > 0) && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {v.use.length > 0 && (
              <div className="rounded-2xl bg-surface2 p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-good"><Icon name="checkCircle" className="h-4 w-4" />{t("Use")}</p>
                <Chips items={v.use} tone="good" />
              </div>
            )}
            {v.avoid.length > 0 && (
              <div className="rounded-2xl bg-surface2 p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-crit"><Icon name="xCircle" className="h-4 w-4" />{t("Avoid")}</p>
                <Chips items={v.avoid} tone="crit" />
              </div>
            )}
          </div>
        )}
        {v.tags.length > 0 && <div><Label>Hashtags</Label><Chips items={v.tags} tone="accent" /></div>}
        {v.rest && <Blocks list={blocks(v.rest)} />}
      </div>
    );
  }
  if (s.key === "rules") {
    const items = blocks(s.body).flatMap((b): Item[] => (b.type === "list" || b.type === "group" ? b.items : [{ text: b.type === "kv" ? `${b.label}: ${b.text}` : b.text }]));
    return (
      <ul className="space-y-2">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3 rounded-2xl bg-surface2 p-3 text-sm leading-relaxed text-ink2">
            <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${TONE.warn.soft}`}><Icon name="alert" className="h-3.5 w-3.5" /></span>
            <div className="min-w-0 flex-1"><ItemBody it={it} /></div>
          </li>
        ))}
      </ul>
    );
  }
  return <Blocks list={blocks(s.body)} numbered={s.key === "pillars"} />;
}

// ---------- a section with its edit mode ----------

function SectionCard({ clientId, s, canEdit, onSaved, startEditing = false, onCancel }: { clientId: number; s: Section; canEdit: boolean; onSaved: () => void; startEditing?: boolean; onCancel?: () => void }) {
  const t = useT();
  const [editing, setEditing] = useState(startEditing);
  const [draft, setDraft] = useState(s.body);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  async function save() {
    setSaving(true);
    setError(undefined);
    try {
      await api(`/admin/clients/${clientId}/brand/${s.key}`, { method: "PUT", body: { body: draft } });
      setEditing(false);
      onSaved();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const meta = s.updated_at ? `${t("Updated")} ${s.updated_at.slice(0, 10)}${s.updated_by ? ` · ${s.updated_by}` : ""}` : null;
  return (
    <section id={anchor(s.key)} className="scroll-mt-28">
      <Bento
        title={
          <span className="flex items-center gap-2.5">
            <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${TONE.accent.soft}`}><Icon name={ICON[s.key] ?? "info"} className="h-4 w-4" /></span>
            {t(s.label)}
            {isDraft(s) && <Pill tone="warn" size="sm">Draft</Pill>}
          </span>
        }
        right={canEdit && !editing ? <Btn tone="ghost" size="sm" onClick={() => { setDraft(s.body); setEditing(true); }}>Edit</Btn> : undefined}
      >
        {editing ? (
          <div className="space-y-2">
            <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={Math.min(24, Math.max(8, draft.split("\n").length + 2))} placeholder={t(s.hint)} className="w-full font-mono text-[13px]" />
            <p className="text-xs text-muted">{t("One point per line. Start with - for a list, 1. for a product with lines under it, Label: for a labelled line. A #hex colour shows as a swatch.")}</p>
            {error && <p className="text-xs text-crit">{error}</p>}
            <div className="flex gap-2">
              <Btn tone="primary" loading={saving} disabled={saving} onClick={save}>Save</Btn>
              <Btn tone="ghost" disabled={saving} onClick={() => { setEditing(false); onCancel?.(); }}>Cancel</Btn>
            </div>
          </div>
        ) : (
          <>
            <SectionView s={s} />
            {meta && <p className="mt-4 text-[11px] text-muted">{meta}</p>}
          </>
        )}
      </Bento>
    </section>
  );
}

// ---------- top of the page ----------

function Glance({ byKey }: { byKey: Record<string, Section> }) {
  const t = useT();
  const promise = byKey.positioning ? firstSentence(byKey.positioning.body) : null;
  const about = byKey.overview ? firstSentence(byKey.overview.body) : null;
  const voice = byKey.voice ? firstSentence(byKey.voice.body) : null;
  const sw = byKey.visual ? swatches(byKey.visual.body) : [];
  const fs = byKey.visual ? fonts(byKey.visual.body) : [];
  if (!promise && !about && !voice && !sw.length) return null;
  return (
    <section aria-label={t("At a glance")} className="grid grid-cols-1 gap-3 lg:grid-cols-[1.5fr_1fr]">
      <div className="rounded-3xl bg-surface p-6 shadow-[var(--shadow-soft)]">
        <p className="text-xs font-medium text-muted">{t(promise ? "The promise" : "Who they are")}</p>
        <p className="mt-2 font-display text-xl leading-snug text-ink md:text-2xl">{promise ?? about}</p>
        {promise && about && <p className="mt-3 text-sm leading-relaxed text-ink2">{about}</p>}
        {voice && (
          <p className="mt-4 flex gap-2.5 rounded-2xl bg-surface2 p-3 text-sm leading-relaxed text-ink2">
            <Icon name="mail" className="mt-0.5 h-4 w-4 text-musawara-ink" />
            <span><span className="font-medium text-ink">{t("Sounds like")}: </span>{voice}</span>
          </p>
        )}
      </div>
      {(sw.length > 0 || fs.length > 0) && (
        <div className="flex flex-col gap-3 rounded-3xl bg-surface p-6 shadow-[var(--shadow-soft)]">
          {sw.length > 0 && <div><Label>Palette</Label><PaletteStrip list={sw} /></div>}
          {fs.length > 0 && (
            <div>
              <Label>Fonts</Label>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {fs.map((f) => <div key={f.name}><p className="text-sm font-semibold text-ink">{f.name}</p>{f.use && <p className="text-xs text-muted">{f.use}</p>}</div>)}
              </div>
            </div>
          )}
          <a href={`#${anchor("visual")}`} className="mt-auto text-xs font-medium text-musawara-ink hover:underline">{t("See visual identity")} →</a>
        </div>
      )}
    </section>
  );
}

/** Contents: follows the reader on wide screens and marks the section in view. */
function Contents({ sections, active }: { sections: Section[]; active: string | null }) {
  const t = useT();
  return (
    <nav aria-label={t("Sections")} className="sticky top-24 hidden self-start lg:block">
      <ol className="space-y-0.5 rounded-2xl bg-white/60 p-2 shadow-[var(--shadow-soft)]">
        {sections.map((s) => (
          <li key={s.key}>
            <a href={`#${anchor(s.key)}`} aria-current={active === s.key ? "location" : undefined} className={`flex min-h-9 items-center gap-2 rounded-xl px-2.5 text-[13px] ${active === s.key ? "bg-surface font-medium text-ink shadow-[var(--shadow-soft)]" : "text-ink2 hover:text-ink"}`}>
              <Icon name={ICON[s.key] ?? "info"} className="h-3.5 w-3.5" />
              <span className="min-w-0 flex-1 truncate">{t(s.label)}</span>
              {isDraft(s) && <span title={t("Draft")} className={`h-1.5 w-1.5 rounded-full ${TONE.warn.dot}`} />}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Which section is in view, for the contents list. */
function useActive(keys: string[]) {
  const [active, setActive] = useState<string | null>(null);
  const sig = keys.join(",");
  useEffect(() => {
    const els = sig.split(",").map((k) => document.getElementById(anchor(k))).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setActive(hit.target.id.slice(3));
      },
      { rootMargin: "-110px 0px -55% 0px" }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [sig]);
  return active ?? keys[0] ?? null;
}

function LinksPanel({ clientId, links, canEdit, onChanged }: { clientId: number; links: Link[]; canEdit: boolean; onChanged: () => void }) {
  const t = useT();
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string>();

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    try {
      await api(`/admin/clients/${clientId}/brand-links`, { body: { label, url } });
      setLabel("");
      setUrl("");
      onChanged();
    } catch (err: any) {
      setError(err.message);
    }
  }
  const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

  if (!links.length && !canEdit) return null;
  return (
    <section id={anchor("links")} className="scroll-mt-28">
      <Bento title={<span className="flex items-center gap-2.5"><span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-surface3 text-ink2"><Icon name="link" className="h-4 w-4" /></span>{t("References")}</span>}>
        {links.length > 0 ? (
          <RowList className="shadow-none ring-1 ring-hair">
            {links.map((l) => (
              <li key={l.id} className="flex min-h-12 items-center gap-3 px-3">
                <a href={l.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 py-2 hover:underline">
                  <span className="block truncate text-sm font-medium text-ink">{l.label}</span>
                  <span className="block truncate text-xs text-muted">{host(l.url)}</span>
                </a>
                {canEdit && <Btn tone="ghost" size="sm" aria-label={`${t("Remove")} ${l.label}`} onClick={async () => { await api(`/admin/clients/${clientId}/brand-links/${l.id}`, { method: "DELETE" }); onChanged(); }}>Remove</Btn>}
              </li>
            ))}
          </RowList>
        ) : (
          <p className="text-sm text-muted">{t("Logo folder, guideline PDF, photo bank: add the links the team keeps reaching for.")}</p>
        )}
        {canEdit && (
          <form onSubmit={add} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t("Label (e.g. Logo folder)")} required className="min-w-0 sm:flex-1" />
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" type="url" required className="min-w-0 sm:flex-[2]" />
            <Btn tone="secondary" type="submit" icon="plus">Add link</Btn>
          </form>
        )}
        {error && <p className="mt-2 text-xs text-crit">{error}</p>}
      </Bento>
    </section>
  );
}

export function BrandKnowledge({ clientId }: { clientId: number }) {
  const t = useT();
  const canEdit = useCan()("content");
  const { data, error, loading, reload } = useApi<Brand>(`/clients/${clientId}/brand`);
  const filled = useMemo(() => (data?.sections ?? []).filter((s) => s.body.trim()), [data]);
  const empty = useMemo(() => (data?.sections ?? []).filter((s) => !s.body.trim()), [data]);
  const byKey = useMemo(() => Object.fromEntries(filled.map((s) => [s.key, s])), [filled]);
  const active = useActive(filled.map((s) => s.key));
  const [adding, setAdding] = useState<string | null>(null);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !data) return <div className="space-y-3"><CardSkeleton lines={3} /><CardSkeleton lines={6} /></div>;

  const total = data.sections.length;
  const drafts = filled.filter(isDraft).length;
  const addingSection = empty.find((s) => s.key === adding);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-ink">{t("Brand knowledge")}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-xs text-muted">
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-24 overflow-hidden rounded-full bg-surface3" aria-hidden>
                <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${(filled.length / total) * 100}%` }} />
              </span>
              <span className="tnum">{filled.length}/{total} {t("sections filled")}</span>
            </span>
            {drafts > 0 && <Pill tone="warn" size="sm">{`${drafts} ${t(drafts === 1 ? "draft to confirm" : "drafts to confirm")}`}</Pill>}
          </div>
        </div>
        {filled.length > 0 && <CopyBtn text={data.markdown} label={t("Copy for AI")} />}
      </header>

      {filled.length === 0 ? (
        <Empty title="No brand knowledge yet" hint={canEdit ? "Start with Overview and Positioning: they fill the summary at the top." : "The team has not filled this in."} />
      ) : (
        <Glance byKey={byKey} />
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[12.5rem_minmax(0,1fr)]">
        {filled.length > 0 && <Contents sections={filled} active={active} />}
        <div className="min-w-0 space-y-4 lg:col-start-2">
          {filled.map((s) => <SectionCard key={s.key + s.updated_at} clientId={clientId} s={s} canEdit={canEdit} onSaved={reload} />)}

          {canEdit && addingSection && (
            <SectionCard key={`new-${addingSection.key}`} clientId={clientId} s={addingSection} canEdit startEditing onCancel={() => setAdding(null)} onSaved={() => { setAdding(null); reload(); }} />
          )}
          {canEdit && empty.length > 0 && (
            <Bento title="Not filled yet" subtitle="Each one adds to what an AI and a new teammate can read.">
              <RowList className="shadow-none ring-1 ring-hair">
                {empty.map((s) => (
                  <li key={s.key} className="flex min-h-14 items-center gap-3 px-3">
                    <Icon name={ICON[s.key] ?? "info"} className="h-4 w-4 text-muted" />
                    <div className="min-w-0 flex-1 py-2">
                      <p className="text-sm font-medium text-ink">{t(s.label)}</p>
                      <p className="text-xs text-muted">{t(s.hint)}</p>
                    </div>
                    <Btn tone="ghost" size="sm" icon="plus" disabled={adding === s.key} onClick={() => setAdding(s.key)}>Add</Btn>
                  </li>
                ))}
              </RowList>
            </Bento>
          )}

          <LinksPanel clientId={clientId} links={data.links} canEdit={canEdit} onChanged={reload} />
        </div>
      </div>
    </div>
  );
}
