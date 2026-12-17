// Create or edit one automation in a Sheet. A new one starts by picking a recipe (it fills sensible defaults), then the form:
// trigger words, up to 6 steps you can reorder, the daily limit and a live preview of what the person receives.
// Checks mirror the Worker (lib/automationUi.ts); the API's own refusals are shown under the field they are about.

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { Btn, ConfirmBtn, Nested, Sheet } from "../../components/kit";
import { FormField, FormGrid } from "../../components/FormField";
import { Callout } from "../../components/Callout";
import { Segmented } from "../../components/Segmented";
import { Icon } from "../../components/icons";
import { api, ApiError } from "../../lib/api";
import { T, useT } from "../../context/LangContext";
import {
  CHANNELS, CHANNEL_NAME, CHANNEL_TRIGGERS, MAX_STEPS, RECIPES, STEP_NAME, TRIGGER_NAME, blankStep, buildPreview, draftFromAutomation, draftFromRecipe, draftToPayload,
  errorField, moveStep, stepMax, stepsAllowed, triggerUses, validateDraft, type Automation, type Draft, type DraftStep, type ErrorField, type Recipe, type StepType,
} from "../../lib/automationUi";

type Props = { clientId: number; automation: Automation | null; onClose: () => void; onSaved: (msg: string) => void };

export function AutomationSheet({ clientId, automation, onClose, onSaved }: Props) {
  const t = useT();
  const [draft, setDraft] = useState<Draft | null>(() => (automation ? draftFromAutomation(automation) : null));
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState<{ field: ErrorField; message: string } | null>(null);

  const set = (patch: Partial<Draft>) => { setDraft((d) => (d ? { ...d, ...patch } : d)); setApiError(null); };
  const errors = useMemo(() => (draft ? validateDraft(draft) : null), [draft]);
  const preview = useMemo(() => (draft ? buildPreview(draft, t) : []), [draft, t]);

  if (!draft || !errors) {
    return (
      <Sheet title="New automation" onClose={onClose}>
        <h2 className="text-lg font-semibold text-ink"><T>Pick a recipe</T></h2>
        <p className="mt-1 text-sm text-ink2"><T>A recipe fills in a sensible start. You can change everything after.</T></p>
        <div className="mt-4 space-y-2">
          {RECIPES.map((r) => (
            <Btn key={r.id} tone="secondary" className="w-full justify-start whitespace-normal py-3 text-left" onClick={() => { setRecipe(r); setDraft(draftFromRecipe(r, "instagram", t)); }}>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">{t(r.name)}</span>
                <span className="mt-0.5 block text-xs font-normal text-muted">{t(r.hint)}</span>
              </span>
            </Btn>
          ))}
        </div>
        <Btn tone="ghost" className="mt-4 w-full" onClick={onClose}>Cancel</Btn>
      </Sheet>
    );
  }

  const uses = triggerUses(draft.trigger_type);
  const show = (k: "name" | "keywords" | "mediaIds" | "limit" | "steps") => (apiError?.field === k ? t(apiError.message) : tried && errors[k] ? t(errors[k]!) : undefined);
  const channelOptions = CHANNELS.filter((c) => CHANNEL_TRIGGERS[c].includes(draft.trigger_type));
  const allowed = stepsAllowed(draft.channel, draft.trigger_type);

  const setStep = (key: number, patch: Partial<DraftStep>) => set({ steps: draft.steps.map((s) => (s.key === key ? { ...s, ...patch } : s)) });
  const save = async () => {
    setTried(true);
    if (!errors.ok) return;
    setBusy(true);
    setApiError(null);
    try {
      const body = draftToPayload(draft);
      if (automation) await api(`/admin/automations/${automation.id}`, { method: "PUT", body });
      else await api("/admin/automations", { method: "POST", body: { ...body, client_id: clientId } });
      onSaved(automation ? "Automation saved" : "Automation created");
    } catch (e) {
      const message = e instanceof ApiError || e instanceof Error ? e.message : "Something went wrong";
      setApiError({ field: errorField(message), message });
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!automation) return;
    try {
      await api(`/admin/automations/${automation.id}`, { method: "DELETE" });
      onSaved("Automation deleted");
    } catch (e: any) {
      setApiError({ field: "general", message: e.message });
    }
  };

  const typeName = recipe?.name ?? TRIGGER_NAME[draft.trigger_type];
  return (
    <Sheet title={automation ? "Edit automation" : "New automation"} onClose={onClose}>
      <h2 className="text-lg font-semibold text-ink">{t(automation ? "Edit automation" : "New automation")}</h2>
      <p className="mt-1 text-sm text-ink2">{t(typeName)}</p>

      <div className="mt-4 space-y-4">
        <FormGrid>
          <FormField label="Name" error={show("name")}>
            <Input value={draft.name} onChange={(e) => set({ name: e.target.value })} maxLength={120} />
          </FormField>
          <FormField label="Channel" hint={draft.channel === "whatsapp" ? "WhatsApp replies are saved, but they do not run yet." : undefined}>
            <NativeSelect value={draft.channel} onChange={(e) => set({ channel: e.target.value as Draft["channel"] })}>
              {channelOptions.map((c) => <option key={c} value={c}>{CHANNEL_NAME[c]}</option>)}
            </NativeSelect>
          </FormField>
        </FormGrid>

        {uses.keywords && (
          <FormField label="Keywords" optional={!uses.keywordsRequired} error={show("keywords")} hint={uses.keywordsRequired ? "Separate with commas. Capital letters do not matter." : "Leave empty to answer everyone. Separate with commas."}>
            <Input value={draft.keywords} onChange={(e) => set({ keywords: e.target.value })} placeholder="info, harga" />
          </FormField>
        )}
        {uses.keywords && (
          <div>
            <p className="mb-1 text-xs font-medium text-ink2"><T>Match</T></p>
            <Segmented label="Match" value={draft.match} onChange={(v) => set({ match: v })} options={[{ value: "contains", label: t("Contains the word") }, { value: "exact", label: t("Exactly the word") }]} fill />
          </div>
        )}
        {uses.post && (
          <FormField label="Only on this post" optional error={show("mediaIds")} hint="Paste a post id to limit it to that post. Leave empty for every post.">
            <Input value={draft.mediaIds} onChange={(e) => set({ mediaIds: e.target.value })} inputMode="numeric" />
          </FormField>
        )}

        <div>
          <p className="mb-2 text-xs font-medium text-ink2"><T>Then it does this, in order</T></p>
          <div className="space-y-3">
            {draft.steps.map((s, i) => {
              const se = errors.step[s.key];
              const textErr = tried ? se?.text : undefined;
              const urlErr = tried ? se?.url : undefined;
              const typeErr = se?.type;
              return (
                <Nested
                  key={s.key}
                  title={<><T>Step</T> {i + 1}</>}
                  right={
                    <span className="flex items-center gap-1">
                      <Btn tone="ghost" size="icon" aria-label={t("Move up")} disabled={i === 0} onClick={() => set({ steps: moveStep(draft.steps, i, -1) })}><Icon name="chevronDown" className="h-4 w-4 rotate-180" /></Btn>
                      <Btn tone="ghost" size="icon" aria-label={t("Move down")} disabled={i === draft.steps.length - 1} onClick={() => set({ steps: moveStep(draft.steps, i, 1) })}><Icon name="chevronDown" className="h-4 w-4" /></Btn>
                      <Btn tone="ghost" size="icon" aria-label={t("Remove step")} onClick={() => set({ steps: draft.steps.filter((x) => x.key !== s.key) })}><Icon name="x" className="h-4 w-4" /></Btn>
                    </span>
                  }
                >
                  <div className="space-y-3">
                    <FormField label="Type" error={typeErr}>
                      <NativeSelect value={s.type} onChange={(e) => setStep(s.key, { type: e.target.value as StepType })}>
                        {(allowed.includes(s.type) ? allowed : [...allowed, s.type]).map((ty) => <option key={ty} value={ty}>{t(STEP_NAME[ty])}</option>)}
                      </NativeSelect>
                    </FormField>
                    {s.type === "send_link" && (
                      <FormField label="Link" error={urlErr} hint="A full address starting with https://">
                        <Input value={s.url} onChange={(e) => setStep(s.key, { url: e.target.value })} inputMode="url" placeholder="https://" />
                      </FormField>
                    )}
                    <FormField
                      label={s.type === "send_link" ? "Text next to the link" : "Message"}
                      optional={s.type === "send_link"}
                      error={textErr}
                      hint={`${s.text.trim().length} / ${stepMax(s.type)}`}
                    >
                      <Textarea value={s.text} onChange={(e) => setStep(s.key, { text: e.target.value })} rows={3} />
                    </FormField>
                  </div>
                </Nested>
              );
            })}
          </div>
          {show("steps") && <p role="alert" className="mt-2 text-xs text-crit">{show("steps")}</p>}
          <Btn tone="secondary" icon="plus" className="mt-3 w-full" disabled={draft.steps.length >= MAX_STEPS} onClick={() => set({ steps: [...draft.steps, blankStep(allowed.includes("send_dm") ? "send_dm" : allowed[0])] })}>Add a step</Btn>
          <p className="mt-1 text-xs text-muted tnum">{draft.steps.length} / {MAX_STEPS}</p>
        </div>

        <Nested title="What they receive">
          <ol className="space-y-2" aria-label={t("Preview")}>
            {preview.map((p, i) =>
              p.side === "note" ? (
                <li key={i} className="flex justify-center">
                  <span className="max-w-full whitespace-pre-line break-words rounded-xl bg-surface2 px-3 py-1 text-center text-xs text-muted">{p.label ? `${p.label}: ` : ""}{p.text}</span>
                </li>
              ) : (
                <li key={i} className={`flex flex-col ${p.side === "out" ? "items-end" : "items-start"}`}>
                  {p.label && <span className="mb-0.5 text-xs text-muted">{p.label}</span>}
                  <span className={`max-w-[85%] whitespace-pre-line break-words rounded-2xl px-3 py-2 text-sm ${p.side === "out" ? "bg-[var(--accent)] text-on-accent" : "bg-surface3 text-ink"}`}>{p.text}</span>
                </li>
              )
            )}
          </ol>
        </Nested>

        <FormField label="Daily limit" error={show("limit")} hint="The most messages this automation sends in one day (Jakarta time), 1 to 1000.">
          <Input value={draft.daily_limit} onChange={(e) => set({ daily_limit: e.target.value })} inputMode="numeric" className="sm:max-w-40" />
        </FormField>

        {!automation && (
          <label className="flex items-center gap-2 text-sm text-ink">
            <Checkbox checked={draft.enabled} onCheckedChange={(v) => set({ enabled: v === true })} />
            <T>Turn it on after saving</T>
          </label>
        )}

        {apiError?.field === "general" && <Callout tone="crit" compact>{t(apiError.message)}</Callout>}
        {tried && !errors.ok && !apiError && <Callout tone="warn" compact>Fix the highlighted fields to save.</Callout>}

        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <Btn tone="primary" loading={busy} onClick={save} className="sm:min-w-32">{automation ? "Save changes" : "Create automation"}</Btn>
          <Btn tone="secondary" onClick={onClose} disabled={busy}>Cancel</Btn>
          {automation && <span className="sm:mr-auto"><ConfirmBtn label="Delete automation" confirmLabel="Tap again to delete" onConfirm={remove} /></span>}
        </div>
      </div>
    </Sheet>
  );
}
