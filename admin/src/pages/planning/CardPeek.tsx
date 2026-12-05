// A card opened over the board or calendar (Notion's centre peek), with a way to the full page. Phones get the bottom sheet.
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Btn, Sheet, useIsPhone } from "../../components/kit";
import { CardSkeleton, ErrorState } from "../../components/ui";
import { CardEditor, pendingSave, useCard } from "./CardEditor";

export function CardPeek({ id, onClose, onChanged, notify }: { id: number; onClose: () => void; onChanged: () => void; notify: (message: string, kind?: "ok" | "err") => void }) {
  const card = useCard(id);
  const phone = useIsPhone();
  const navigate = useNavigate();
  const body = (
    <>
      <Btn tone="ghost" size="sm" className="mb-2" onClick={() => void pendingSave(id).then(() => navigate(`/planning/${id}`))}>Open full page</Btn>
      {card.error ? <ErrorState message={card.error} onRetry={card.reload} />
        : !card.data ? <CardSkeleton lines={8} />
          : <CardEditor data={card.data} onChanged={onChanged} onDeleted={onClose} notify={notify} />}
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
