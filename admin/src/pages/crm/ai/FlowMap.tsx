// The agent's steps drawn as a map: the first step on top, the other steps below in a grid. Click a step to open it.
import { Btn } from "../../../components/kit";
import { useT } from "../../../context/LangContext";
import type { FlowStep } from "../../../../shared/aiFlow";

function Node({ n, step, onOpen, wide }: { n: number; step: FlowStep; onOpen: (s: FlowStep) => void; wide?: boolean }) {
  const t = useT();
  return (
    <Btn tone="secondary" onClick={() => onOpen(step)} className={`h-auto min-h-12 justify-start gap-2 whitespace-normal px-3 py-2 text-left ${wide ? "w-full sm:w-72" : "w-full"}`}>
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface3 text-xs font-semibold text-ink2">{n}</span>
      <span className="min-w-0 flex-1 truncate text-sm">{step.name ? t(step.name) : t("Untitled step")}</span>
    </Btn>
  );
}

const Line = () => <span aria-hidden className="mx-auto block h-6 w-px bg-ink/20" />;

export function FlowMap({ steps, open }: { steps: FlowStep[]; open: (s: FlowStep) => void }) {
  const t = useT();
  const [head, ...rest] = steps;
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-soft)]">
      <p className="mb-3 text-xs text-muted">{t("Every chat starts at the top and moves to the step that fits.")}</p>
      <div className="flex flex-col items-center">
        <Node n={1} step={head} onOpen={open} wide />
        {rest.length > 0 && (
          <>
            <Line />
            <div className="w-full rounded-2xl border border-dashed border-ink/20 p-3">
              <p className="mb-2 text-center text-xs text-muted">{t("The first step picks one of these")}</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{rest.map((b, i) => <Node key={b.id} n={i + 2} step={b} onOpen={open} />)}</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
