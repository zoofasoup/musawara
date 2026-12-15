// The properties on a board card, each one clickable and editable right there (Notion's board cards): pick the person, the day,
// the format or the project without opening the card. Each pick saves on its own, like the properties inside the card.
import { useState, type ReactNode } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { DatePanel } from "@/components/ui/date-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "../../context/LangContext";
import { api, useApi } from "../../lib/api";
import { FORMATS } from "../../../worker/lib/planning";
import { formatFromKind } from "../../../worker/lib/notion";

type Owner = { id: number; name: string };
export type ChipCard = { id: number; client_id: number; kind: string; planned_date: string | null; owner_user_id: number | null; project_id: number | null };
type Props = { card: ChipCard; label: string; onSaved: () => void; onError: (message: string) => void };

/** Looks like plain text until you point at it, then like a button. */
const trigger = "press -mx-1 inline-flex max-w-full min-w-0 items-center gap-1 rounded-md px-1 py-0.5 text-left hover:bg-surface3";

async function patch(card: ChipCard, body: object, { onSaved, onError }: Props) {
  try { await api(`/admin/plan/cards/${card.id}`, { method: "PATCH", body }); onSaved(); }
  catch (e: any) { onError(e.message || "Could not save"); }
}

function Choices({ options, value, onPick }: { options: { value: string; label: string }[]; value: string; onPick: (v: string) => void }) {
  return (
    <DropdownMenuContent align="start" className="min-w-44">
      {options.map((o) => (
        <DropdownMenuItem key={o.value} onClick={() => onPick(o.value)} className={o.value === value ? "font-medium" : ""}>
          <span className="w-4 text-xs">{o.value === value ? "✓" : ""}</span>{o.label}
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  );
}

export function OwnerChip({ owners, name, children, ...p }: Props & { owners: Owner[]; name: string | null; children: ReactNode }) {
  const t = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`${p.label}: PIC`} className={trigger}>{children}</DropdownMenuTrigger>
      <Choices value={String(p.card.owner_user_id ?? "")} onPick={(v) => void patch(p.card, { owner_user_id: v ? Number(v) : null }, p)}
        options={[{ value: "", label: t("Unassigned") }, ...owners.map((o) => ({ value: String(o.id), label: o.name }))]} />
      <span className="sr-only">{name}</span>
    </DropdownMenu>
  );
}

export function DateChip({ children, ...p }: Props & { children: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger aria-label={`${p.label}: ${t("Target post")}`} className={trigger}>{children}</PopoverTrigger>
      <PopoverContent align="start" className="w-auto gap-1 p-2">
        <DatePanel value={p.card.planned_date ?? ""} onPick={(v) => { if (v !== (p.card.planned_date ?? "")) void patch(p.card, { planned_date: v || null }, p); setOpen(false); }} />
      </PopoverContent>
    </Popover>
  );
}

export function FormatChip({ children, ...p }: Props & { children: ReactNode }) {
  const t = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`${p.label}: Format`} className={trigger}>{children}</DropdownMenuTrigger>
      <Choices value={formatFromKind(p.card.kind)} onPick={(format) => void patch(p.card, { format }, p)} options={FORMATS.map((f) => ({ value: f, label: t(f) }))} />
    </DropdownMenu>
  );
}

function ProjectChoices({ card, ...p }: Props) {
  const t = useT();
  const projects = useApi<{ projects: { id: number; client_id: number; title: string }[] }>("/admin/plan/projects/options");
  const pick = async (v: string) => {
    const before = card.project_id;
    try {
      if (v) await api(`/admin/plan/projects/${v}/link`, { body: { cards: [card.id] } });
      else if (before) await api(`/admin/plan/projects/${before}/unlink`, { body: { cards: [card.id] } });
      p.onSaved();
    } catch (e: any) { p.onError(e.message || "Could not save"); }
  };
  const mine = projects.data?.projects.filter((x) => x.client_id === card.client_id) ?? [];
  return <Choices value={String(card.project_id ?? "")} onPick={pick} options={[{ value: "", label: t("Empty") }, ...mine.map((x) => ({ value: String(x.id), label: x.title }))]} />;
}

export function ProjectChip({ children, ...p }: Props & { children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`${p.label}: Project`} className={trigger}>{children}</DropdownMenuTrigger>
      <ProjectChoices {...p} />
    </DropdownMenu>
  );
}
