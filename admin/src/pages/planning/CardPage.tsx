// A planning card as its own page: /planning/:id.
import { useNavigate, useParams } from "react-router-dom";
import { Btn, useNotify } from "../../components/kit";
import { PageHeader } from "../../components/PageHeader";
import { CardSkeleton, ErrorState } from "../../components/ui";
import { CardEditor, useCard } from "./CardEditor";

export function CardPage() {
  const id = Number(useParams().id);
  const card = useCard(id);
  const navigate = useNavigate();
  const { notify, node } = useNotify();
  return (
    <div className="mx-auto max-w-3xl">
      {node}
      <PageHeader title="Content card" actions={<Btn onClick={() => navigate("/planning")}>Back to Content Plan</Btn>} />
      <div className="mt-4">
        {card.error ? <ErrorState message={card.error} onRetry={card.reload} />
          : !card.data ? <CardSkeleton lines={8} />
            : <CardEditor key={id} data={card.data} onChanged={card.reload} onDeleted={() => navigate("/planning")} notify={notify} />}
      </div>
    </div>
  );
}
