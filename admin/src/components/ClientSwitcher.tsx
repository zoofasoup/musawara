// Which client these pages are about, at the right of the client tabs (the same card as the CRM's number switcher).
// Choosing another client keeps you on the same section. On a phone it shrinks to the logo so the bar stays one line.
import { useLocation, useNavigate } from "react-router-dom";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Check, ChevronsUpDown } from "@/lib/icons";
import { useApi } from "../lib/api";
import { useT } from "../context/LangContext";
import { ClientAvatar } from "./Layout";

type Client = { id: number; name: string; logo_url: string | null; brand_color: string };

export function ClientSwitcher({ current, subtitle }: { current: Client; subtitle: string }) {
  const t = useT();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const list = useApi<{ clients: Client[] }>("/admin/clients"); // optional: without it the menu only offers the client list
  const section = pathname.split("/")[3]; // /c/:id/<section>/...
  const open = (id: number) => navigate(section ? `/c/${id}/${section}` : `/c/${id}`);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`${t("Change client")}: ${current.name}`} className="press flex min-h-11 shrink-0 items-center gap-2.5 rounded-2xl bg-surface px-1.5 py-1 text-left shadow-[var(--shadow-soft)] hover:bg-surface2 md:max-w-xs md:px-2.5">
        <ClientAvatar name={current.name} logoUrl={current.logo_url} color={current.brand_color} size={8} />
        <span className="hidden min-w-0 flex-1 md:block">
          <span className="block truncate text-sm font-medium text-ink">{current.name}</span>
          <span className="tnum block truncate text-xs text-muted">{subtitle}</span>
        </span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[70dvh] min-w-64">
        {/* on a phone the card shows the logo only, so the name and sync time are read here */}
        <p className="px-2 py-1.5 text-xs text-muted md:hidden"><span className="block text-sm font-medium text-ink">{current.name}</span>{subtitle}</p>
        {(list.data?.clients ?? []).map((c) => (
          <DropdownMenuItem key={c.id} onClick={() => c.id !== current.id && open(c.id)} className="gap-2.5 py-2">
            <ClientAvatar name={c.name} logoUrl={c.logo_url} color={c.brand_color} size={8} />
            <span className="min-w-0 truncate text-sm text-ink">{c.name}</span>
            {c.id === current.id && <Check className="ml-auto h-4 w-4 shrink-0 text-musawara-ink" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem onClick={() => navigate("/clients")} className="text-xs font-medium text-musawara-ink">{t("All clients")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
