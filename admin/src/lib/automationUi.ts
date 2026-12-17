// Pure helpers for the Automations screen (pages/automations): recipes with sensible defaults, the plain-words summary of a trigger,
// the live preview of what a person receives, checks that mirror the Worker's validators (so the form can say what is wrong before
// saving; the API still has the last word), and the plain reasons behind a run's status. No React and no imports from the app, so it
// runs under node:test. The server shapes live in worker/lib/automation.ts; automationUi.test.ts checks that every recipe passes them.

export type Channel = "instagram" | "facebook" | "whatsapp";
export type TriggerType = "comment_keyword" | "story_mention" | "story_reply" | "live_comment" | "dm_keyword" | "new_follower_ask";
export type StepType = "send_dm" | "send_link" | "ask_follow" | "public_reply";
export type Match = "contains" | "exact";
export type Step = { type: "send_dm"; text: string } | { type: "send_link"; url: string; text?: string } | { type: "ask_follow"; text: string } | { type: "public_reply"; text: string };
export type Automation = {
  id: number;
  client_id: number;
  name: string;
  channel: Channel;
  trigger_type: TriggerType;
  trigger: { keywords: string[]; match: Match; media_ids?: string[] };
  actions: { steps: Step[] };
  enabled: boolean;
  daily_limit: number;
  sent_total?: number;
  last_run_at?: string | null;
};
export type Run = { id: number; external_event_id: string; sender_ref: string; status: "sent" | "skipped" | "failed"; reason: string | null; created_at: string };

type Translate = (s: string) => string;
const same: Translate = (s) => s;

export const MAX_STEPS = 6;
export const CHANNELS: Channel[] = ["instagram", "facebook", "whatsapp"];
export const CHANNEL_NAME: Record<Channel, string> = { instagram: "Instagram", facebook: "Facebook", whatsapp: "WhatsApp" };
/** Which channel can run which trigger (the same table the Worker uses). */
export const CHANNEL_TRIGGERS: Record<Channel, TriggerType[]> = {
  instagram: ["comment_keyword", "story_mention", "story_reply", "live_comment", "dm_keyword", "new_follower_ask"],
  facebook: ["comment_keyword", "dm_keyword", "new_follower_ask"],
  whatsapp: ["dm_keyword"],
};
export const STEP_NAME: Record<StepType, string> = { send_dm: "Send a message", send_link: "Send a link", ask_follow: "Ask to follow first", public_reply: "Reply under the comment" };

/** Which fields a trigger needs. Keywords are required on the two keyword triggers and optional on the rest that carry text. */
export const triggerUses = (type: TriggerType) => ({
  keywords: type !== "story_mention" && type !== "new_follower_ask",
  keywordsRequired: type === "comment_keyword" || type === "dm_keyword",
  post: type === "comment_keyword" || type === "live_comment" || type === "story_reply",
});

// ------------------------------------------------------------------ recipes

export type RecipeId = "comment" | "story_mention" | "story_reply" | "live" | "dm" | "follow";
export type Recipe = { id: RecipeId; name: string; hint: string; trigger_type: TriggerType; keywords: string[]; match: Match; steps: Step[] };

export const RECIPES: Recipe[] = [
  {
    id: "comment", name: "Comment keyword to DM", hint: "Someone comments a keyword on a post and gets a private message.", trigger_type: "comment_keyword", keywords: ["info"], match: "contains",
    steps: [{ type: "public_reply", text: "Thank you! Please check your DMs." }, { type: "send_dm", text: "Hi! Here is the information you asked for." }],
  },
  { id: "story_mention", name: "Story mention reply", hint: "Someone mentions the account in their story and gets a thank-you.", trigger_type: "story_mention", keywords: [], match: "contains", steps: [{ type: "send_dm", text: "Thank you for mentioning us!" }] },
  { id: "story_reply", name: "Story reply", hint: "Someone replies to a story and gets an answer. Add keywords to answer only some replies.", trigger_type: "story_reply", keywords: [], match: "contains", steps: [{ type: "send_dm", text: "Thanks for your reply! Here is more." }] },
  { id: "live", name: "Live comment to DM", hint: "Someone comments during a live video and gets a private message.", trigger_type: "live_comment", keywords: ["info"], match: "contains", steps: [{ type: "send_dm", text: "Hi! Thanks for joining the live. Here is the link you asked for." }] },
  { id: "dm", name: "DM keyword reply", hint: "Someone sends a keyword in a message and gets an automatic reply.", trigger_type: "dm_keyword", keywords: ["price"], match: "contains", steps: [{ type: "send_dm", text: "Hi! Here is our price list." }] },
  {
    id: "follow", name: "Ask for follow", hint: "Someone's first message asks them to follow first, then sends the reward.", trigger_type: "new_follower_ask", keywords: [], match: "contains",
    steps: [{ type: "ask_follow", text: "Follow us first, then send me a message again and I will send it over." }, { type: "send_dm", text: "Thank you for following! Here it is." }],
  },
];
export const recipeById = (id: RecipeId) => RECIPES.find((r) => r.id === id)!;
export const recipeOfType = (type: TriggerType): Recipe => RECIPES.find((r) => r.trigger_type === type)!;

// ------------------------------------------------------------------ the form's draft

export type DraftStep = { key: number; type: StepType; text: string; url: string };
export type Draft = {
  name: string;
  channel: Channel;
  trigger_type: TriggerType;
  keywords: string; // one per line or separated by commas
  match: Match;
  mediaIds: string; // same
  steps: DraftStep[];
  daily_limit: string;
  enabled: boolean;
};

let stepKey = 1;
const toDraftStep = (s: Step): DraftStep => ({ key: stepKey++, type: s.type, text: "text" in s && s.text ? s.text : "", url: s.type === "send_link" ? s.url : "" });

/** A new draft from a recipe. The channel is the recipe's natural one (Instagram, or WhatsApp for nothing here), the user can change it. */
export function draftFromRecipe(r: Recipe, channel: Channel = "instagram", t: Translate = same): Draft {
  // the name, keywords and message starters come in the reader's language (they are text the client's customers will see)
  const steps = r.steps.map((s): Step => (s.type === "send_link" ? s : { ...s, text: t(s.text) }));
  return { name: t(r.name), channel, trigger_type: r.trigger_type, keywords: r.keywords.map(t).join(", "), match: r.match, mediaIds: "", steps: steps.map(toDraftStep), daily_limit: "200", enabled: false };
}
export function draftFromAutomation(a: Automation): Draft {
  return { name: a.name, channel: a.channel, trigger_type: a.trigger_type, keywords: a.trigger.keywords.join(", "), match: a.trigger.match, mediaIds: (a.trigger.media_ids ?? []).join(", "), steps: a.actions.steps.map(toDraftStep), daily_limit: String(a.daily_limit), enabled: a.enabled };
}
export const blankStep = (type: StepType = "send_dm"): DraftStep => ({ key: stepKey++, type, text: "", url: "" });

/** "a, b\nc" to ["a","b","c"], trimmed, empty and repeated entries dropped. */
export function splitList(raw: string): string[] {
  const out: string[] = [];
  for (const part of raw.split(/[,\n]/)) {
    const s = part.trim();
    if (s && !out.includes(s)) out.push(s);
  }
  return out;
}

/** Move a step one place up (-1) or down (1); out of range leaves the list as it is. */
export function moveStep<T>(list: T[], index: number, by: -1 | 1): T[] {
  const to = index + by;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  const next = list.slice();
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** A trigger change can leave steps the new trigger cannot run (public reply outside comments, ask to follow outside Instagram). */
export function stepsAllowed(channel: Channel, type: TriggerType): StepType[] {
  return ["send_dm", "send_link", ...(channel === "instagram" ? (["ask_follow"] as StepType[]) : []), ...(type === "comment_keyword" ? (["public_reply"] as StepType[]) : [])];
}

/** The body for POST / PUT (the client id is added by the caller on create). */
export function draftToPayload(d: Draft) {
  const keywords = triggerUses(d.trigger_type).keywords ? splitList(d.keywords) : [];
  const media = triggerUses(d.trigger_type).post ? splitList(d.mediaIds) : [];
  return {
    name: d.name.trim(),
    channel: d.channel,
    trigger_type: d.trigger_type,
    trigger: { keywords, match: d.match, ...(media.length ? { media_ids: media } : {}) },
    actions: {
      steps: d.steps.map((s) => {
        const text = s.text.trim();
        if (s.type === "send_link") return text ? { type: "send_link" as const, url: s.url.trim(), text } : { type: "send_link" as const, url: s.url.trim() };
        return { type: s.type, text };
      }),
    },
    daily_limit: Number(d.daily_limit),
    enabled: d.enabled,
  };
}

// ------------------------------------------------------------------ checks (mirror the Worker; messages are i18n keys)

export type DraftErrors = { name?: string; keywords?: string; mediaIds?: string; limit?: string; steps?: string; step: Record<number, { text?: string; url?: string; type?: string }>; ok: boolean };

export function validateDraft(d: Draft): DraftErrors {
  const e: DraftErrors = { step: {}, ok: true };
  const bad = (k: "name" | "keywords" | "mediaIds" | "limit" | "steps", msg: string) => { e[k] = msg; e.ok = false; };
  if (!d.name.trim()) bad("name", "Give the automation a name.");
  else if (d.name.trim().length > 120) bad("name", "The name is up to 120 characters.");
  const uses = triggerUses(d.trigger_type);
  if (uses.keywords) {
    const kw = splitList(d.keywords);
    if (kw.length === 0 && uses.keywordsRequired) bad("keywords", "Add at least one keyword.");
    else if (kw.length > 20) bad("keywords", "Use at most 20 keywords.");
    else if (kw.some((k) => k.length > 60)) bad("keywords", "Each keyword is up to 60 characters.");
  }
  if (uses.post) {
    const ids = splitList(d.mediaIds);
    if (ids.length > 20) bad("mediaIds", "Use at most 20 post ids.");
    else if (ids.some((m) => m.length > 64 || !/^[\w.-]+$/.test(m))) bad("mediaIds", "A post id looks wrong. Use the number or code from the post, nothing else.");
  }
  const limit = Number(d.daily_limit);
  if (!/^\d+$/.test(d.daily_limit.trim()) || limit < 1 || limit > 1000) bad("limit", "The daily limit is a whole number from 1 to 1000.");
  if (d.steps.length === 0) bad("steps", "Add at least one step.");
  else if (d.steps.length > MAX_STEPS) bad("steps", "Use at most 6 steps.");
  const allowed = stepsAllowed(d.channel, d.trigger_type);
  d.steps.forEach((s) => {
    const se: { text?: string; url?: string; type?: string } = {};
    if (!allowed.includes(s.type)) se.type = s.type === "ask_follow" ? "Ask to follow works on Instagram only." : "A reply under the comment only works with a comment trigger.";
    const text = s.text.trim();
    const max = s.type === "send_dm" ? 1000 : s.type === "send_link" ? 500 : s.type === "ask_follow" ? 500 : 300;
    if (s.type === "send_link") {
      let ok = false;
      try { ok = new URL(s.url.trim()).protocol === "https:"; } catch { ok = false; }
      if (!ok) se.url = "A link must be a full https address, like https://example.com";
      else if (s.url.trim().length > 500) se.url = "The link is up to 500 characters.";
      if (text.length > max) se.text = "The text next to a link is up to 500 characters.";
    } else if (!text) se.text = "Write the message.";
    else if (text.length > max) se.text = `Up to ${max} characters.`;
    if (se.text || se.url || se.type) { e.step[s.key] = se; e.ok = false; }
  });
  return e;
}

/** The text limit shown beside a step's box. */
export const stepMax = (type: StepType) => (type === "send_dm" ? 1000 : type === "public_reply" ? 300 : 500);

// ------------------------------------------------------------------ words for the list and the preview

const TRIGGER_WORDS: Record<TriggerType, { any: string; some: string }> = {
  comment_keyword: { any: "Someone comments on a post", some: "Someone comments" },
  live_comment: { any: "Someone comments during a live", some: "Someone comments in a live" },
  story_reply: { any: "Someone replies to a story", some: "Someone replies to a story with" },
  dm_keyword: { any: "Someone sends a message", some: "Someone sends a message with" },
  story_mention: { any: "Someone mentions the account in a story", some: "Someone mentions the account in a story" },
  new_follower_ask: { any: "Someone sends their first message", some: "Someone sends their first message" },
};
export const TRIGGER_NAME: Record<TriggerType, string> = {
  comment_keyword: "Comment keyword", live_comment: "Live comment", story_reply: "Story reply", dm_keyword: "DM keyword", story_mention: "Story mention", new_follower_ask: "Ask for follow",
};

/** "Someone comments “info” or “harga” on 1 post", in plain words. `t` translates the fixed phrases. */
export function triggerSummary(a: Pick<Automation, "trigger_type" | "trigger">, t: Translate = same): string {
  const w = TRIGGER_WORDS[a.trigger_type];
  const kw = a.trigger.keywords;
  const posts = a.trigger.media_ids?.length ?? 0;
  const quoted = kw.slice(0, 3).map((k) => `“${k}”`).join(` ${t("or")} `) + (kw.length > 3 ? ` +${kw.length - 3}` : "");
  const base = kw.length && triggerUses(a.trigger_type).keywords ? `${t(w.some)} ${quoted}` : t(w.any);
  const how = kw.length && a.trigger.match === "exact" && triggerUses(a.trigger_type).keywords ? ` (${t("exact words only")})` : "";
  const scope = posts ? ` ${t(posts === 1 ? "on 1 chosen post" : "on chosen posts")}` : "";
  return base + how + scope;
}

/** What each step does, one short line, for the list. */
export function stepsSummary(steps: Step[], t: Translate = same): string {
  const n = (type: Step["type"]) => steps.filter((s) => s.type === type).length;
  const parts: string[] = [];
  if (n("public_reply")) parts.push(t("public reply"));
  const msgs = n("send_dm") + n("send_link");
  if (msgs) parts.push(msgs === 1 ? t("1 message") : `${msgs} ${t("messages")}`);
  if (n("ask_follow")) parts.push(t("follow request"));
  return parts.join(" + ");
}

export type PreviewItem = { side: "in" | "out" | "note"; text: string; label?: string };
const SAMPLE_IN: Record<TriggerType, string> = {
  comment_keyword: "", live_comment: "", story_reply: "", dm_keyword: "", story_mention: "Mentioned you in a story", new_follower_ask: "Hi!",
};

/**
 * What the person sees, top to bottom: what they did, then each step. A public reply is shown as a note (it sits under their
 * comment, not in the chat). Steps after "ask to follow" wait until the person follows, so a note says so.
 */
export function buildPreview(d: Pick<Draft, "trigger_type" | "keywords" | "steps">, t: Translate = same): PreviewItem[] {
  const kw = splitList(d.keywords);
  const sample = kw[0] ?? "";
  const items: PreviewItem[] = [];
  const inText = d.trigger_type === "story_mention" ? t(SAMPLE_IN.story_mention) : d.trigger_type === "new_follower_ask" ? t(SAMPLE_IN.new_follower_ask) : sample || t("(any text)");
  items.push({ side: "in", text: inText, label: t(TRIGGER_NAME[d.trigger_type]) });
  let waiting = false;
  for (const s of d.steps) {
    const text = s.text.trim();
    if (waiting) { items.push({ side: "note", text: t("Sent once they follow the account") }); waiting = false; }
    if (s.type === "public_reply") items.push({ side: "note", text: text || t("(public reply)"), label: t("Reply under the comment") });
    else if (s.type === "send_link") items.push({ side: "out", text: [text, s.url.trim() || "https://…"].filter(Boolean).join("\n") });
    else if (s.type === "ask_follow") { items.push({ side: "out", text: text || t("(follow request)") }); waiting = true; }
    else items.push({ side: "out", text: text || t("(message)") });
  }
  return items;
}

// ------------------------------------------------------------------ runs

export type RunTone = "good" | "warn" | "crit" | "neutral" | "accent";
export const STATUS_NAME: Record<Run["status"], string> = { sent: "Sent", skipped: "Skipped", failed: "Failed" };

const META_CODES: Record<string, string> = {
  "190": "The Meta token has expired. Connect it again in Configuration.",
  "10": "Meta has not allowed this app to message this person.",
  "200": "Meta has not allowed this app to message this person.",
  "551": "This person cannot be messaged right now.",
  "613": "Meta is limiting how fast messages go out. Try again later.",
  "4": "Meta is limiting how fast messages go out. Try again later.",
  "17": "Meta is limiting how fast messages go out. Try again later.",
};
const REASONS: Record<string, string> = {
  no_permission: "Meta has not granted message permission yet.",
  daily_limit: "The daily limit was reached, so this one was left out.",
  duplicate: "Meta delivered this event twice. It was answered once.",
  no_actions: "Nothing in this automation could be sent for this event.",
  awaiting_follow: "Asked them to follow first. The rest is sent once they follow.",
  no_target: "Meta did not say who to send this to.",
  network: "Could not reach Meta. Nothing was sent.",
  error: "Something went wrong on our side. Nothing was sent.",
  processing: "Still being handled.",
};

/** A run's reason in plain words (an i18n key, except Meta codes which carry the number). */
export function reasonText(status: Run["status"], reason: string | null, t: Translate = same): string {
  if (!reason) return status === "sent" ? t("Message sent.") : status === "failed" ? t("It failed without a reason.") : t("Skipped without a reason.");
  if (REASONS[reason]) return t(REASONS[reason]);
  const m = /^meta_(\d+)$/.exec(reason);
  if (m) return META_CODES[m[1]] ? `${t(META_CODES[m[1]])} (${m[1]})` : `${t("Meta refused the message.")} (${m[1]})`;
  return `${t("Stopped:")} ${reason}`;
}

/** Colour of a run: sent is good (waiting for a follow is accent), a missing permission is a warning, other skips are quiet, failures are red. */
export function runTone(status: Run["status"], reason: string | null): RunTone {
  if (status === "sent") return reason === "awaiting_follow" ? "accent" : "good";
  if (status === "failed") return "crit";
  return reason === "no_permission" ? "warn" : "neutral";
}

/** True when nothing was ever sent by any automation: the page then explains what Meta needs. An empty list counts. */
export const noRunEverSent = (list: Array<{ sent_total?: number }>) => list.every((a) => !a.sent_total);

/** The number of runs of one status in the last 7 days from GET /:id/runs. */
export const sentThisWeek = (counts: Record<string, number> | undefined) => counts?.sent ?? 0;

// ------------------------------------------------------------------ the API's own refusals

export type ErrorField = "name" | "keywords" | "mediaIds" | "limit" | "steps" | "general";

/** Which field an API validation message belongs to, so it can be shown under that field. Anything unknown stays general. */
export function errorField(message: string): ErrorField {
  const m = message.toLowerCase();
  if (/name/.test(m)) return "name";
  if (/media id|media_ids|post id/.test(m)) return "mediaIds";
  if (/keyword/.test(m)) return "keywords";
  if (/daily_limit|limit/.test(m)) return "limit";
  if (/step|message needs|link must|follow|public reply|unknown step|text/.test(m)) return "steps";
  return "general";
}
