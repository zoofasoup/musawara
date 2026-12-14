// A small (i) next to a marketing term. Tap, click or Enter/Space opens a popover with one plain sentence
// (works on touch and keyboard, not hover only). Renders nothing for terms without an explanation.
import { useT } from "../context/LangContext";
import { jargonFor } from "../lib/jargon";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

export function JargonHint({ term }: { term: string }) {
  const t = useT();
  const text = jargonFor(term);
  if (!text) return null;
  return (
    <Popover>
      {/* Phones and tablets make every button at least 44px (index.css). The button stays a clear 44px tap area there, pulled
          back with a negative margin so the row does not grow; only the 16px circle inside is drawn. */}
      <PopoverTrigger
        aria-label={`${term}: ${t("What does this mean?")}`}
        className="inline-flex size-4 shrink-0 items-center justify-center rounded-full text-muted outline-none hover:text-ink max-lg:-m-3.5 focus-visible:[&>span]:ring-2 focus-visible:[&>span]:ring-ring"
      >
        <span aria-hidden="true" className="inline-flex size-4 items-center justify-center rounded-full border border-border text-[10px] font-semibold leading-none">i</span>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 text-xs font-normal normal-case tracking-normal text-ink">
        <p><b className="font-semibold">{term}</b>. {t(text)}</p>
      </PopoverContent>
    </Popover>
  );
}
