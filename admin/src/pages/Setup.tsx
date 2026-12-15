// Setup of one client (audit PR 12, under More, Owners only): what is connected and the onboarding checklist, on one page.
// Each connection says where it is done; this page connects nothing itself. The old /c/:id/onboarding lands here.

import { Link } from "react-router-dom";
import { useApi } from "../lib/api";
import { PageHeader } from "../components/PageHeader";
import { SectionTitle } from "../components/ui";
import { Pill, RowList, type Tone } from "../components/kit";
import { Icon, type IconName } from "../components/icons";
import { useT } from "../context/LangContext";
import { Onboarding } from "./Onboarding";

type Row = { key: string; icon: IconName; label: string; state: string; tone: Tone; hint: string; to?: string; action?: string };

export function Setup({ clientId }: { clientId: number }) {
  const t = useT();
  const base = `/c/${clientId}`;
  const meta = useApi<{ accounts: unknown[] }>(`/clients/${clientId}/meta`);
  const organic = useApi<{ accounts: { client_id: number; ig_username: string }[] }>("/admin/organic");
  const shopee = useApi<{ configured: boolean; connected: boolean }>(`/shopee/status?client_id=${clientId}`);
  const jubelio = useApi<{ connected: boolean }>(`/jubelio/status?client_id=${clientId}`);

  const checking = { state: "Checking…", tone: "neutral" as Tone };
  const failed = { state: "Could not check", tone: "warn" as Tone };
  const ads = meta.data?.accounts.length ?? 0;
  const ig = organic.data?.accounts.filter((a) => a.client_id === clientId) ?? [];

  const rows: Row[] = [
    {
      key: "meta", icon: "chart", label: "Meta ad accounts",
      ...(meta.error ? failed : !meta.data ? checking : ads ? { state: `${ads} linked`, tone: "good" } : { state: "Not linked", tone: "warn" }),
      hint: "Spend, leads and results on Overview and Ads.", to: "/settings/accounts", action: "Configuration",
    },
    {
      key: "ig", icon: "camera", label: "Instagram",
      ...(organic.error ? failed : !organic.data ? checking : ig.length ? { state: ig.map((a) => `@${a.ig_username}`).join(", "), tone: "good" } : { state: "Not tracked", tone: "warn" }),
      hint: "Posts and reach on the Content tab.", to: `${base}/organic`, action: "Content tab",
    },
    {
      key: "shopee", icon: "tag", label: "Shopee",
      ...(shopee.error ? failed : !shopee.data ? checking : shopee.data.connected ? { state: "Connected", tone: "good" } : !shopee.data.configured ? { state: "Not set up for the agency", tone: "neutral" } : { state: "Not connected", tone: "neutral" }),
      hint: "Orders on the Sales tab.", to: `${base}/sales?source=shopee`, action: "Sales tab",
    },
    {
      key: "jubelio", icon: "database", label: "Jubelio",
      ...(jubelio.error ? failed : !jubelio.data ? checking : jubelio.data.connected ? { state: "Connected", tone: "good" } : { state: "Not used", tone: "neutral" }),
      hint: "Orders from every channel on the Sales tab. Linked by the developer.",
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Setup" subtitle="What is connected for this client, and the onboarding checklist." />
      <section>
        <SectionTitle>Connections</SectionTitle>
        <RowList>
          {rows.map((r) => (
            <li key={r.key} className="flex min-h-16 flex-wrap items-center gap-3 px-4 py-3">
              <Icon name={r.icon} className="h-4 w-4 shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{t(r.label)}</p>
                <p className="text-xs text-muted">{t(r.hint)}</p>
              </div>
              <Pill tone={r.tone}>{r.state}</Pill>
              {r.to && <Link to={r.to} className="inline-flex min-h-11 md:min-h-8 items-center text-xs font-medium text-ink2 underline underline-offset-2 hover:text-ink">{t(r.action!)}</Link>}
            </li>
          ))}
        </RowList>
      </section>
      <section>
        <Onboarding clientId={clientId} embedded />
      </section>
    </div>
  );
}
