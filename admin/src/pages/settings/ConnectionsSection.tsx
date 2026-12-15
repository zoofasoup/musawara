// Connections: every outside account the system pulls from, in one place. Meta (the shared token plus extra labelled tokens),
// marketplaces, Jubelio and WhatsApp. Each row says what it is, whether it works, and who it serves.
import { useState } from "react";
import { Link } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { api, useApi } from "../../lib/api";
import { Btn, ConfirmBtn, Panel, Pill, Section, type Notify } from "../../components/kit";
import { Icon } from "../../components/icons";
import { MetaSection, type TokenStatus } from "./MetaSection";

type MetaToken = { id: number; label: string; account_count: number; ok?: boolean; name?: string; error?: string };
type Overview = {
  shopee: { configured: boolean; shops: { client_id: number; client_name: string; shop_id: number; last_sync_at: string | null; last_error: string | null }[] };
  jubelio: { configured: boolean; client_id: number | null };
};

function Row({ icon, title, note, tone, children }: { icon: string; title: string; note: string; tone?: "good" | "warn" | "crit" | "neutral"; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <Icon name={icon as any} className="h-5 w-5 shrink-0 text-muted" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">{title}</p>
        <p className="truncate text-xs text-muted">{note}</p>
      </div>
      {tone && <Pill tone={tone}>{tone === "good" ? "Connected" : tone === "crit" ? "Problem" : tone === "warn" ? "Not connected" : "Info"}</Pill>}
      {children}
    </div>
  );
}

function ExtraTokens({ notify }: { notify: Notify }) {
  const list = useApi<{ tokens: MetaToken[] }>("/admin/meta-tokens");
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r: any = await api("/admin/meta-tokens", { method: "POST", body: { label, token } });
      notify(r.ok ? "Token saved and accepted by Meta." : `Token saved, but Meta says: ${r.error ?? "not valid"}`, r.ok ? "ok" : "err");
      setLabel(""); setToken(""); setAdding(false); list.reload();
    } catch (err: any) { notify(err.message, "err"); } finally { setSaving(false); }
  };
  const remove = async (id: number) => {
    try { await api(`/admin/meta-tokens/${id}`, { method: "DELETE" }); list.reload(); } catch (err: any) { notify(err.message, "err"); }
  };

  const tokens = list.data?.tokens ?? [];
  return (
    <Section id="meta-tokens" icon="key" title="More Meta tokens" hint="For a client whose ad account sits in another Business Manager. Pick the token on the ad account under Ad accounts; accounts without one use the shared token above."
      action={<Btn tone="secondary" size="icon" icon={adding ? "x" : "plus"} onClick={() => setAdding(!adding)} aria-label={adding ? "Cancel" : "Add Meta token"} title={adding ? "Cancel" : "Add Meta token"} />}>
      <Panel className="p-3">
        {adding && (
          <form onSubmit={add} className="mb-2 grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label, e.g. BM Client X" aria-label="Token label" />
            <Input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste token (EAA…)" aria-label="Meta access token" autoComplete="off" spellCheck={false} className="font-mono" />
            <Btn type="submit" tone="primary" loading={saving} disabled={!label.trim() || !token.trim()}>Save</Btn>
          </form>
        )}
        {tokens.length === 0 && !adding && <p className="py-2 text-xs text-muted">None yet. Everything uses the shared token.</p>}
        {tokens.map((t) => (
          <Row key={t.id} icon="key" title={t.label} note={`${t.account_count} ad account${t.account_count === 1 ? "" : "s"}${t.name ? ` · ${t.name}` : ""}${t.error ? ` · ${t.error}` : ""}`} tone={t.ok ? "good" : "crit"}>
            <ConfirmBtn label="Delete" onConfirm={() => remove(t.id)} />
          </Row>
        ))}
      </Panel>
    </Section>
  );
}

export function ConnectionsSection({ token, notify }: { token: ReturnType<typeof useApi<TokenStatus>>; notify: Notify }) {
  const ov = useApi<Overview>("/admin/connections");
  const d = ov.data;
  return (
    <div className="space-y-6">
      <MetaSection state={token} notify={notify} />
      <ExtraTokens notify={notify} />
      <Section id="marketplaces" icon="building" title="Marketplaces" hint="Each shop is connected per client, from that client's Setup.">
        <Panel className="divide-y divide-border p-3">
          {d && !d.shopee.configured && <Row icon="building" title="Shopee" note="Not set up on the server yet (partner key missing)" tone="warn" />}
          {d?.shopee.configured && d.shopee.shops.length === 0 && <Row icon="building" title="Shopee" note="No shop connected yet" tone="warn" />}
          {d?.shopee.shops.map((s) => (
            <Row key={s.client_id} icon="building" title={`Shopee · ${s.client_name}`} note={s.last_error ?? (s.last_sync_at ? `Last sync ${s.last_sync_at}` : "Not synced yet")} tone={s.last_error ? "crit" : "good"}>
              <Btn tone="ghost" size="icon" icon="pencil" render={<Link to={`/c/${s.client_id}/setup`} />} nativeButton={false} aria-label={`Setup: ${s.client_name}`} />
            </Row>
          ))}
          <Row icon="building" title="Tokopedia and TikTok Shop" note="Not available yet" tone="neutral" />
        </Panel>
      </Section>
      <Section id="jubelio" icon="chart" title="Jubelio" hint="Stock and order data. One login for the whole system, linked to one client.">
        <Panel className="p-3">
          <Row icon="chart" title="Jubelio" note={d?.jubelio.configured ? `Linked to client #${d.jubelio.client_id}` : "Not set up on the server yet"} tone={d?.jubelio.configured ? "good" : "warn"} />
        </Panel>
      </Section>
      <Section id="whatsapp" icon="users" title="WhatsApp" hint="Numbers are scanned and managed in the CRM.">
        <Panel className="p-3">
          <Row icon="users" title="WhatsApp numbers" note="Scan the QR and assign numbers to people" ><Btn tone="secondary" render={<Link to="/crm/connection" />} nativeButton={false}>Open Numbers</Btn></Row>
        </Panel>
      </Section>
    </div>
  );
}
