// One square button that flips between light and dark (Profile → Appearance keeps the System option and the backgrounds).
import { Btn } from "./kit";
import { Icon } from "./icons";
import { useTheme } from "../lib/theme";
import { useT } from "../context/LangContext";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { dark, setTheme } = useTheme();
  const t = useT();
  const label = t(dark ? "Switch to light mode" : "Switch to dark mode");
  return (
    <Btn tone="secondary" onClick={() => setTheme(dark ? "light" : "dark")} aria-label={label} title={label} className={`w-11 p-0 md:w-8 ${className}`}>
      <span key={dark ? "sun" : "moon"} className="swap-in inline-flex" aria-hidden><Icon name={dark ? "sun" : "moon"} className="h-4 w-4" /></span>
    </Btn>
  );
}
