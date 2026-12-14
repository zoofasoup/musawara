// Pages and documents (audit roadmap PR 1). A document is the Plate value as JSON text: an array of block nodes.
// `projects.notes` (plain text, 4000 characters) is wrapped as one paragraph per line, the same as the editor spike does.

export type PlateNode = { type?: string; children: unknown[]; [k: string]: unknown };
export const MAX_DOC_BYTES = 512 * 1024;
/** One snapshot per page every 10 minutes at most. */
export const SNAPSHOT_EVERY_MS = 10 * 60 * 1000;

/** Plain notes → Plate paragraphs. An empty note is one empty paragraph so the editor always has a block to type in. */
export function notesToDoc(notes: string | null | undefined): PlateNode[] {
  const lines = (notes ?? "").replace(/\r\n?/g, "\n").split("\n");
  return lines.map((line) => ({ type: "p", children: [{ text: line }] }));
}

/** Plate value → plain text (one line per top-level block, nested blocks flattened). */
export function docToText(nodes: unknown): string {
  const walk = (n: any): string => {
    if (!n || typeof n !== "object") return "";
    if (typeof n.text === "string") return n.text;
    return Array.isArray(n.children) ? n.children.map(walk).join("") : "";
  };
  return Array.isArray(nodes) ? nodes.map(walk).join("\n") : "";
}

/** Returns an error sentence, or null when `value` is a storable Plate value. */
export function checkDoc(value: unknown): string | null {
  if (!Array.isArray(value)) return "The document must be a list of blocks.";
  if (value.length > 5000) return "The document has too many blocks.";
  for (const n of value) {
    if (!n || typeof n !== "object" || Array.isArray(n) || !Array.isArray((n as PlateNode).children)) return "Every block needs a children list.";
  }
  if (new TextEncoder().encode(JSON.stringify(value)).length > MAX_DOC_BYTES) return "The document is too large.";
  return null;
}

/**
 * Makes sure a project has its page, document, tasks/cards databases and default views. Safe to run again: every insert
 * is guarded, so an existing document is never overwritten. Returns the page id, or null when the project is gone.
 */
export async function ensureProjectPage(db: D1Database, projectId: number, actorId: number | null = null): Promise<number | null> {
  const p = await db.prepare("SELECT id, client_id, title, notes FROM projects WHERE id=?").bind(projectId).first<{ id: number; client_id: number; title: string; notes: string }>();
  if (!p) return null;
  await db.prepare("INSERT OR IGNORE INTO pages (kind, title, client_id, project_id, created_by) VALUES ('project', ?, ?, ?, ?)").bind(p.title, p.client_id, p.id, actorId).run();
  const page = await db.prepare("SELECT id FROM pages WHERE project_id=? AND kind='project'").bind(p.id).first<{ id: number }>();
  const pageId = page!.id;
  await db.prepare("INSERT OR IGNORE INTO documents (page_id, body_json) VALUES (?, ?)").bind(pageId, JSON.stringify(notesToDoc(p.notes))).run();
  for (const [source, title, views] of [
    ["tasks", "Tasks", [["Table", "table"], ["Board", "board"]]],
    ["content_plans", "Content", [["Table", "table"], ["Board", "board"]]],
  ] as const) {
    await db.prepare("INSERT OR IGNORE INTO databases (page_id, source, title) VALUES (?, ?, ?)").bind(pageId, source, title).run();
    const d = await db.prepare("SELECT id FROM databases WHERE page_id=? AND source=?").bind(pageId, source).first<{ id: number }>();
    const has = await db.prepare("SELECT COUNT(*) n FROM views WHERE database_id=?").bind(d!.id).first<{ n: number }>();
    if (!has!.n) {
      for (const [i, [name, kind]] of views.entries()) {
        await db.prepare("INSERT INTO views (database_id, name, kind, position, created_by) VALUES (?,?,?,?,?)").bind(d!.id, name, kind, i, actorId).run();
      }
    }
  }
  return pageId;
}

/** Every project gets its page. Idempotent; returns how many pages were created. */
export async function backfillProjectPages(db: D1Database): Promise<number> {
  const { results } = await db.prepare("SELECT p.id FROM projects p WHERE NOT EXISTS (SELECT 1 FROM pages g WHERE g.project_id=p.id AND g.kind='project')").all<{ id: number }>();
  for (const r of results) await ensureProjectPage(db, r.id);
  return results.length;
}

/** The page that holds a task's body (its notes, checklist), made on first use. Safe to run again and under a race. */
export async function ensureTaskPage(db: D1Database, taskId: number, actorId: number | null = null): Promise<number | null> {
  const found = () => db.prepare("SELECT page_id FROM documents WHERE task_id=?").bind(taskId).first<{ page_id: number }>();
  const existing = await found();
  if (existing) return existing.page_id;
  const t = await db.prepare("SELECT id, client_id, project_id, title FROM tasks WHERE id=?").bind(taskId).first<{ id: number; client_id: number; project_id: number | null; title: string }>();
  if (!t) return null;
  const page = await db.prepare("INSERT INTO pages (kind, title, client_id, project_id, created_by) VALUES ('page', ?, ?, ?, ?) RETURNING id").bind(t.title, t.client_id, t.project_id, actorId).first<{ id: number }>();
  const made = await db.prepare("INSERT OR IGNORE INTO documents (page_id, task_id, body_json) VALUES (?, ?, ?)").bind(page!.id, taskId, JSON.stringify(notesToDoc(""))).run();
  if (!made.meta.changes) {
    // Someone else made it first: drop our spare page and use theirs.
    await db.prepare("DELETE FROM pages WHERE id=?").bind(page!.id).run();
    return (await found())!.page_id;
  }
  return page!.id;
}

export const VIEW_KINDS = ["table", "board", "calendar", "timeline"] as const;
export const SORT_KEYS = ["manual", "due", "title", "status"] as const;
export const GROUP_KEYS = ["none", "status", "owner"] as const;
export type ViewConfig = { owner: string; status: string; q: string; sort: (typeof SORT_KEYS)[number]; group: (typeof GROUP_KEYS)[number] };

/** Cleans a saved-view config: only known keys survive and every value is bounded, so nothing odd is stored. */
export function cleanViewConfig(v: unknown): ViewConfig {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const str = (x: unknown, max: number) => (typeof x === "string" ? x.slice(0, max) : "");
  return {
    owner: str(o.owner, 12), status: ["todo", "doing", "review", "done"].includes(o.status as string) ? (o.status as string) : "", q: str(o.q, 80),
    sort: (SORT_KEYS as readonly unknown[]).includes(o.sort) ? (o.sort as ViewConfig["sort"]) : "manual",
    group: (GROUP_KEYS as readonly unknown[]).includes(o.group) ? (o.group as ViewConfig["group"]) : "none",
  };
}

/** Ids of the people @mentioned in a Plate value (inline nodes `{ type: "mention", userId }`), each once. */
export function mentionIds(nodes: unknown): number[] {
  const found = new Set<number>();
  const walk = (n: any) => {
    if (!n || typeof n !== "object") return;
    if (n.type === "mention" && Number.isInteger(n.userId) && n.userId > 0) found.add(n.userId);
    if (Array.isArray(n.children)) n.children.forEach(walk);
  };
  if (Array.isArray(nodes)) nodes.forEach(walk);
  return [...found];
}

/** Records new mentions (people in `now` but not in `before`, never yourself) for team members who may open the page's brand. */
export async function recordMentions(db: D1Database, page: { id: number; client_id: number | null }, before: unknown, now: unknown, byUserId: number): Promise<number> {
  const old = new Set(mentionIds(before));
  let added = 0;
  for (const uid of mentionIds(now)) {
    if (old.has(uid) || uid === byUserId) continue;
    const r = await db.prepare(
      `INSERT OR IGNORE INTO mentions (page_id, user_id, by_user_id)
       SELECT ?, u.id, ? FROM users u WHERE u.id=? AND u.role='admin' AND u.staff_role IN ('owner','content')
         AND (u.staff_role='owner' OR ? IS NULL OR EXISTS (SELECT 1 FROM user_clients uc WHERE uc.user_id=u.id AND uc.client_id=?))`
    ).bind(page.id, byUserId, uid, page.client_id, page.client_id).run();
    added += r.meta.changes ?? 0;
  }
  return added;
}
