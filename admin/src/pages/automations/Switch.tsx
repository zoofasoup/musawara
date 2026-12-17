// On / off switch for one automation. Built on Base UI's Switch (a span with role="switch", keyboard and screen reader ready), styled
// with tokens only. The hit area grows to 44px on phones through the pseudo element.
import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "@/lib/utils";

export function Switch({ checked, onCheckedChange, label, disabled }: { checked: boolean; onCheckedChange: (on: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <SwitchPrimitive.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "press relative inline-flex h-6 w-10 shrink-0 items-center rounded-full bg-surface3 p-0.5 outline-none transition-colors after:absolute after:-inset-2 focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40 disabled:opacity-50 data-checked:bg-[var(--accent)]"
      )}
    >
      <SwitchPrimitive.Thumb className="block size-5 rounded-full bg-surface shadow-[var(--shadow-soft)] transition-[translate] duration-200 ease-[var(--ease-out)] data-checked:translate-x-4" />
    </SwitchPrimitive.Root>
  );
}
