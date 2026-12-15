// Which client these pages are about, at the right of the client tabs (the same card as the CRM's number switcher).
// Choosing another client keeps you on the same section. On a phone it shrinks to the logo so the bar stays one line.
import { useLocation, useNavigate } from "react-router-dom";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Check, ChevronsUpDown } from "@/lib/icons";
import { useApi } from "../lib/api";
import { useClientScope } from "../context/ClientScope";
import { useT } from "../context/LangContext";
import { ClientAvatar } from "./Layout";
import { Icon } from "./icons";

type Client = { id: number; name: string; logo_url: string | null; brand_color: string };

/** `current` null = no client chosen yet (any page that is not inside /c/:id): the button reads "All clients" and a pick opens that client. */
export function ClientSwitcher({ current: fixed, subtitle = "", bar = false, scoped = false, wide = false }: { current: Client | null; subtitle?: string; bar?: boolean; scoped?: boolean; wide?: boolean }) {
  const t = useT();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const list = useApi<{ clients: Client[] }>("/admin/clients"); // optional: without it the menu only offers the client list
  const section = pathname.startsWith("/c/") ? pathname.split("/")[3] : undefined; // /c/:id/<section>/...
  // On the pages that follow the team's client choice (Content, Approvals, Projects, Board, Data input) the picker sets that choice and
  // stays put; everywhere else it opens the client.
  const scope = useClientScope();
  const current = scoped ? (list.data?.clients.find((c) => c.id === scope.clientId) ?? null) : fixed;
  const open = (id: number) => (scoped ? scope.setClientId(id) : navigate(section ? `/c/${id}/${section}` : `/c/${id}`));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={current ? `${t("Change client")}: ${current.name}` : t("All clients")} className={bar
        ? `press flex h-10 min-w-0 items-center gap-2 rounded-xl border border-border bg-card px-2 text-left hover:bg-surface2 ${wide ? "w-full" : "w-40 shrink-0 lg:w-48"}`
        : "press flex min-h-11 md:min-h-8 shrink-0 items-center gap-2 rounded-2xl bg-surface px-1 py-1 text-left shadow-[var(--shadow-soft)] hover:bg-surface2 md:max-w-xs md:px-2"}>
        {current
          ? <ClientAvatar name={current.name} logoUrl={current.logo_url} color={current.brand_color} size={bar ? 6 : 8} />
          : <Icon name="building" className="h-4 w-4 shrink-0 text-ink2" />}
        {bar ? (
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{current ? current.name : t("All clients")}</span>
        ) : current && (
          <span className="hidden min-w-0 flex-1 md:block">
            <span className="block truncate text-sm font-medium text-ink">{current.name}</span>
            <span className="tnum block truncate text-xs text-muted">{subtitle}</span>
          </span>
        )}
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[70dvh] min-w-64">
        {/* on a phone the card shows the logo only, so the name and sync time are read here */}
        {current && <p className={`px-2 py-1 text-xs text-muted ${bar ? "" : "md:hidden"}`}><span className="block text-sm font-medium text-ink">{current.name}</span>{subtitle}</p>}
        {(list.data?.clients ?? []).map((c) => (
          <DropdownMenuItem key={c.id} onClick={() => c.id !== current?.id && open(c.id)} className="gap-2 py-2">
            <ClientAvatar name={c.name} logoUrl={c.logo_url} color={c.brand_color} size={8} />
            <span className="min-w-0 truncate text-sm text-ink">{c.name}</span>
            {c.id === current?.id && <Check className="ml-auto h-4 w-4 shrink-0 text-musawara-ink" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem onClick={() => (scoped ? scope.setClientId(null) : navigate("/clients"))} className="text-xs font-medium text-musawara-ink">{t("All clients")}{scoped && !current && <Check className="ml-auto h-4 w-4 shrink-0 text-musawara-ink" />}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
