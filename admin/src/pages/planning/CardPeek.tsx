// A card opened over the board or calendar (Notion's centre peek), with a way to the full page. Phones get the bottom sheet.
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useT } from "../../context/LangContext";
import { BASE } from "../../lib/api";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Btn, Sheet, useIsPhone } from "../../components/kit";
import { CardSkeleton, ErrorState } from "../../components/ui";
import { CardEditor, pendingSave, useCard } from "./CardEditor";

/** `ids` is the order of the cards on the board: the arrows step to the card before and after without closing the peek. */
export function CardPeek({ id, ids = [], onStep, onClose, onChanged, notify }: { id: number; ids?: number[]; onStep?: (id: number) => void; onClose: () => void; onChanged: () => void; notify: (message: string, kind?: "ok" | "err") => void }) {
  const t = useT();
  const card = useCard(id);
  const phone = useIsPhone();
  const navigate = useNavigate();
  const at = ids.indexOf(id);
  const prev = at > 0 ? ids[at - 1] : null;
  const next = at >= 0 && at < ids.length - 1 ? ids[at + 1] : null;
  const go = (to: number | null) => { if (to != null && onStep) void pendingSave(id).then(() => onStep(to)); };
  const copyLink = () => {
    void navigator.clipboard?.writeText(`${location.origin}${BASE}/planning/${id}`).then(() => notify(t("Link copied")), () => {});
  };
  // [ and ] (or the arrow keys while no field has the cursor) step through the cards, like Notion's peek.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el?.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "[" || e.key === "ArrowUp") { e.preventDefault(); go(prev); }
      if (e.key === "]" || e.key === "ArrowDown") { e.preventDefault(); go(next); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const body = (
    <>
      <div className="-mt-1 mb-3 flex items-center gap-1 pr-8">
        <Btn tone="ghost" size="sm" onClick={() => void pendingSave(id).then(() => navigate(`/planning/${id}`))} aria-label={t("Open full page")} title={t("Open full page")} className="text-base">⤢</Btn>
        {ids.length > 1 && (
          <>
            <Btn tone="ghost" size="sm" disabled={prev == null} onClick={() => go(prev)} aria-label={t("Previous card")} title={`${t("Previous card")} ([)`}>↑</Btn>
            <Btn tone="ghost" size="sm" disabled={next == null} onClick={() => go(next)} aria-label={t("Next card")} title={`${t("Next card")} (])`}>↓</Btn>
            {at >= 0 && <span className="tnum ml-1 text-xs text-muted">{at + 1}/{ids.length}</span>}
          </>
        )}
        <Btn tone="ghost" size="sm" icon="copy" className="ml-auto" onClick={copyLink} aria-label={t("Copy link")} title={t("Copy link")} />
      </div>
      {card.error ? <ErrorState message={card.error} onRetry={card.reload} />
        : !card.data ? <CardSkeleton lines={8} />
          : <CardEditor data={card.data} onChanged={() => { onChanged(); card.reload(); }} onDeleted={onClose} notify={notify} />}
    </>
  );
  if (phone) return <Sheet title="Content card" onClose={onClose}>{body}</Sheet>;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="block max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogTitle className="sr-only">Content card</DialogTitle>
        <DialogDescription className="sr-only">Properties, brief and discussion of this card</DialogDescription>
        {body}
      </DialogContent>
    </Dialog>
  );
}
