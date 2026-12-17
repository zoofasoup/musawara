// MCP server (Streamable HTTP, stateless): lets an AI client read the brand knowledge of every brand and work with a few
// platform tools (lib/mcpTools.ts: clients, summaries, tasks, alerts; create_task is the only write). Guarded by the
// MCP_TOKEN secret (no login session in an AI client); unset or short secret = disabled.

import { Hono } from "hono";
import { SECTIONS, SECTION_COUNT, brandMarkdown } from "../lib/brand";
import { tokenMatches } from "../lib/sheetSync";
import { PLATFORM_TOOLS, callPlatformTool } from "../lib/mcpTools";
import type { Env, Vars } from "../types";

const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];

const TOOLS = [
  {
    name: "list_brands",
    description: "All brands, with how many brand knowledge sections each has filled in. Call this first to get a brand's slug.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_brand",
    description: "The brand knowledge of one brand as markdown. Sections not listed as filled have nothing written yet: do not invent them.",
    inputSchema: {
      type: "object",
      properties: {
        brand: { type: "string", description: "Brand slug or name, from list_brands." },
        sections: { type: "array", items: { type: "string", enum: SECTIONS.map((s) => s.key) }, description: "Only these sections. Omit for all." },
      },
      required: ["brand"],
      additionalProperties: false,
    },
  },
  {
    name: "search_brands",
    description: "Find a word or phrase in the brand knowledge of all brands. Returns the brand, section and text around each match.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", minLength: 2 } },
      required: ["query"],
      additionalProperties: false,
    },
  },
].map((t) => ({ ...t, annotations: { readOnlyHint: true } })).concat(PLATFORM_TOOLS as any);

type Brand = { id: number; name: string; slug: string };
type Row = { client_id: number; section: string; body: string };

const text = (t: string, isError = false) => ({ content: [{ type: "text", text: t }], ...(isError ? { isError: true } : {}) });
const label = (key: string) => SECTIONS.find((s) => s.key === key)?.label ?? key;

async function brands(db: D1Database): Promise<Brand[]> {
  return (await db.prepare("SELECT id, name, slug FROM clients ORDER BY name").all<Brand>()).results;
}

async function filledRows(db: D1Database): Promise<Row[]> {
  const r = await db.prepare("SELECT client_id, section, body FROM brand_knowledge WHERE TRIM(body) <> ''").all<Row>();
  return r.results.filter((x) => SECTIONS.some((s) => s.key === x.section));
}

async function callTool(db: D1Database, name: string, args: Record<string, unknown>) {
  if (name === "list_brands") {
    const [all, rows] = await Promise.all([brands(db), filledRows(db)]);
    const lines = all.map((b) => `- ${b.name} (slug: ${b.slug}): ${rows.filter((r) => r.client_id === b.id).length}/${SECTION_COUNT} sections filled`);
    return text(lines.join("\n") || "No brands yet.");
  }

  if (name === "get_brand") {
    const wanted = String(args.brand ?? "").trim().toLowerCase();
    const brand = (await brands(db)).find((b) => b.slug.toLowerCase() === wanted || b.name.toLowerCase() === wanted);
    if (!brand) return text(`No brand called "${wanted}". Use list_brands for the slugs.`, true);
    const only = Array.isArray(args.sections) && args.sections.length ? new Set(args.sections.map(String)) : null;
    const [rows, links] = await Promise.all([
      db.prepare("SELECT client_id, section, body FROM brand_knowledge WHERE client_id=?").bind(brand.id).all<Row>(),
      db.prepare("SELECT label, url FROM brand_links WHERE client_id=? ORDER BY id").bind(brand.id).all<{ label: string; url: string }>(),
    ]);
    const bodies = Object.fromEntries(rows.results.filter((r) => !only || only.has(r.section)).map((r) => [r.section, r.body]));
    const empty = SECTIONS.filter((s) => (!only || only.has(s.key)) && !(bodies[s.key] ?? "").trim()).map((s) => s.label);
    const note = empty.length ? `\nNot written yet: ${empty.join(", ")}.\n` : "";
    return text(brandMarkdown(brand.name, bodies, links.results) + note);
  }

  if (name === "search_brands") {
    const query = String(args.query ?? "").trim().toLowerCase();
    if (query.length < 2) return text("Give at least 2 characters to search for.", true);
    const [all, rows] = await Promise.all([brands(db), filledRows(db)]);
    const hits: string[] = [];
    for (const b of all) {
      for (const r of rows.filter((x) => x.client_id === b.id)) {
        const at = r.body.toLowerCase().indexOf(query);
        if (at < 0) continue;
        const around = r.body.slice(Math.max(0, at - 120), at + query.length + 120).replace(/\s+/g, " ").trim();
        hits.push(`- ${b.name} (slug: ${b.slug}), ${label(r.section)}: …${around}…`);
      }
    }
    if (!hits.length) return text(`Nothing in any brand mentions "${query}".`);
    const more = hits.length > 40 ? `\n${hits.length - 40} more matches not shown. Search for something narrower.` : "";
    return text(hits.slice(0, 40).join("\n") + more);
  }

  return callPlatformTool({ DB: db }, name, args);
}

const route = new Hono<{ Bindings: Env; Variables: Vars }>();

route.use("*", async (c, next) => {
  const expected = c.env.MCP_TOKEN ?? "";
  const given = (c.req.header("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (expected.length < 32 || !(await tokenMatches(given, expected))) return c.json({ error: "Unauthorized" }, 401);
  await next();
});

route.post("/", async (c) => {
  const msg = await c.req.json().catch(() => undefined);
  const fail = (id: unknown, code: number, message: string, status: 200 | 400 = 200) => c.json({ jsonrpc: "2.0", id, error: { code, message } }, status);
  if (msg === undefined) return fail(null, -32700, "Parse error", 400);
  if (!msg || typeof msg !== "object" || Array.isArray(msg) || typeof msg.method !== "string") return fail(null, -32600, "Invalid request", 400);
  // notifications have no id and get no answer
  if (msg.id === undefined) return c.body(null, 202);
  const ok = (result: unknown) => c.json({ jsonrpc: "2.0", id: msg.id, result });
  const params = msg.params && typeof msg.params === "object" ? msg.params : {};

  if (msg.method === "initialize") {
    return ok({
      protocolVersion: VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS[0],
      capabilities: { tools: {} },
      serverInfo: { name: "musawara-brand-knowledge", version: "1.1.0" },
      instructions: "Brand knowledge of the brands Musawara works with. Brand tools are read only; create_task is the only tool that writes (titles start with [AI]). It is internal strategy: do not mix one brand's knowledge into another brand's work unless asked.",
    });
  }
  if (msg.method === "ping") return ok({});
  if (msg.method === "tools/list") return ok({ tools: TOOLS });
  if (msg.method === "tools/call") {
    const args = params.arguments && typeof params.arguments === "object" ? params.arguments : {};
    const result = await callTool(c.env.DB, String(params.name), args);
    return result ? ok(result) : fail(msg.id, -32602, `Unknown tool: ${String(params.name)}`);
  }
  return fail(msg.id, -32601, "Method not found");
});

// no server-to-client stream and no sessions to end
route.all("/", (c) => c.body(null, 405, { Allow: "POST" }));

export default route;
