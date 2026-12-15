// Admin settings: one part at a time (Meta token, clients, ad accounts, team) behind a menu of its own on the left, in the order to set them up.

import { PageHeader } from "../components/PageHeader";
import { useApi } from "../lib/api";
import { Navigate, useParams } from "react-router-dom";
import { SideNav, type SideItem } from "../components/SideNav";
import { AccountsSection, accountHealth } from "./settings/AccountsSection";
import { ClientsSection } from "./settings/ClientsSection";
import type { TokenStatus } from "./settings/MetaSection";
import { ConnectionsSection } from "./settings/ConnectionsSection";
import { TeamSection } from "./settings/TeamSection";
import { useNotify } from "../components/kit";

export function AdminSettings() {
  const clients = useApi<{ clients: any[] }>("/admin/clients");
  const accounts = useApi<{ accounts: any[] }>("/admin/accounts");
  const team = useApi<{ users: any[]; invites: any[] }>("/admin/users");
  const token = useApi<TokenStatus>("/admin/token/status");
  const metaTokens = useApi<{ tokens: { id: number; label: string }[] }>("/admin/meta-tokens?check=0");
  const { notify, node } = useNotify();

  const clientList = clients.data?.clients ?? [];
  const accountList = accounts.data?.accounts ?? [];
  const tokenOk = Boolean(token.data?.configured && token.data.ok);
  const needAttention = accountList.filter((a) => accountHealth(a).key !== "ok").length;

  const { section: rawSection = "connections" } = useParams();
  const section = rawSection === "meta" ? "connections" : rawSection;
  const items: SideItem[] = [
    { to: "/settings/connections", label: "Connections", icon: "key", note: token.loading ? "…" : tokenOk ? "Connected" : token.data?.configured ? "Rejected" : "Not connected", tone: token.loading ? "neutral" : tokenOk ? "good" : token.data?.configured ? "crit" : "warn" },
    { to: "/settings/clients", label: "Clients", icon: "building", note: String(clientList.length) },
    { to: "/settings/accounts", label: "Ad accounts", icon: "chart", note: accountList.length === 0 ? "None" : needAttention ? `${needAttention} to check` : String(accountList.length), tone: needAttention ? "warn" : undefined },
    { to: "/settings/team", label: "Team", icon: "users", note: String(team.data?.users.length ?? 0) },
  ];
  if (!items.some((i) => i.to === `/settings/${section}`)) return <Navigate to="/settings/connections" replace />;

  return (
    <div className="mx-auto max-w-5xl pb-24">
      <PageHeader title="Configuration" subtitle="For the whole team, Owners only. Set up in order: connect your accounts, add clients, link their ad accounts, then invite people." />
      <SideNav label="Configuration" items={items}>
        {section === "connections" && <ConnectionsSection token={token} notify={notify} />}
        {section === "clients" && <ClientsSection state={clients} notify={notify} />}
        {section === "accounts" && <AccountsSection accounts={accounts} clients={clientList} tokens={metaTokens.data?.tokens ?? []} tokenOk={tokenOk} reloadClients={clients.reload} notify={notify} />}
        {section === "team" && <TeamSection state={team} clients={clientList} notify={notify} />}
      </SideNav>
      {node}
    </div>
  );
}
