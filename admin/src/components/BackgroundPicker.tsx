// Pick the picture behind the app for one mode: Plain or one of three quiet pictures. A tile row, not a form control,
// so it uses plain buttons (see the allowlist in uiStandard.test.ts). Pictures live in public/bg: l1..l3 light, d1..d3 dark.
import { useT } from "../context/LangContext";
import { ASSET_BASE } from "../lib/api";
import type { BgId, Mode } from "../lib/theme";

const OPTIONS: { id: BgId; label: string }[] = [
  { id: "none", label: "Plain" },
  { id: "1", label: "Sky" },
  { id: "2", label: "Silk" },
  { id: "3", label: "Dunes" },
];
const DARK_LABELS: Record<string, string> = { "1": "Night clouds", "2": "Silk", "3": "Misty hills" };

export function BackgroundPicker({ mode, value, onChange }: { mode: Mode; value: BgId; onChange: (id: BgId) => void }) {
  const t = useT();
  const title = mode === "light" ? "Light background" : "Dark background";
  return (
    <div role="group" aria-label={t(title)} className="space-y-2">
      <p className="text-xs font-medium text-ink2">{t(title)}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {OPTIONS.map((o) => {
          const label = mode === "dark" && o.id !== "none" ? DARK_LABELS[o.id] : o.label;
          const on = value === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.id)}
              className={`press group flex min-w-0 flex-col gap-1 rounded-xl p-1 text-left transition-shadow ${on ? "ring-2 ring-accent" : "ring-1 ring-hair hover:ring-ink/20"}`}
            >
              <span
                className="block h-16 w-full rounded-lg bg-bg bg-cover bg-center"
                style={o.id === "none" ? undefined : { backgroundImage: `url('${ASSET_BASE}/bg/${mode === "light" ? "l" : "d"}${o.id}.jpg')` }}
              />
              <span className={`truncate px-1 pb-1 text-xs ${on ? "font-medium text-ink" : "text-muted"}`}>{t(label)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
