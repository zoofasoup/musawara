// The agent's steps drawn as a map: the first step on top, the steps it can lead to in a grid, the hand-over at the bottom. Click a step to open it.
import { Btn } from "../../../components/kit";
import { useT } from "../../../context/LangContext";
import { BRANCHES, HAND_OVER, TRIAGE, type FlowStep } from "./aiSample";

function Node({ step, onOpen, wide }: { step: FlowStep; onOpen: (s: FlowStep) => void; wide?: boolean }) {
  const t = useT();
  return (
    <Btn tone="secondary" onClick={() => onOpen(step)} className={`h-auto min-h-12 justify-start gap-2 whitespace-normal px-3 py-2 text-left ${wide ? "w-full sm:w-72" : "w-full"}`}>
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface3 text-xs font-semibold text-ink2">{step.id}</span>
      <span className="min-w-0 flex-1 truncate text-sm">{t(step.name)}</span>
    </Btn>
  );
}

const Line = () => <span aria-hidden className="mx-auto block h-6 w-px bg-ink/20" />;

export function FlowMap({ open }: { open: (s: FlowStep) => void }) {
  const t = useT();
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-soft)]">
      <p className="mb-3 text-xs text-muted">{t("Every chat starts at the top, goes to the step that fits, and can end with a person.")}</p>
      <div className="flex flex-col items-center">
        <Node step={TRIAGE} onOpen={open} wide />
        <Line />
        <div className="w-full rounded-2xl border border-dashed border-ink/20 p-3">
          <p className="mb-2 text-center text-xs text-muted">{t("Triage picks one of these")}</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{BRANCHES.map((b) => <Node key={b.id} step={b} onOpen={open} />)}</div>
        </div>
        <Line />
        <Node step={HAND_OVER} onOpen={open} wide />
      </div>
    </div>
  );
}
