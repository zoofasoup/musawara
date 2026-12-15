// Light / Dark / System. The choice is remembered in this browser (`ma_theme`, default System) and shown as the `dark`
// class on <html>. index.html sets the class before the first paint with the same rule, so there is no flash; this module
// keeps it in step afterwards (choice changed in Profile, OS switched while on System, printing).
import { useSyncExternalStore } from "react";

export type ThemePref = "light" | "dark" | "system";
export const THEME_KEY = "ma_theme";

const media = () => (typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null);

export function readTheme(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export const isDark = (pref: ThemePref) => pref === "dark" || (pref === "system" && !!media()?.matches);

const listeners = new Set<() => void>();
let pref: ThemePref = typeof window === "undefined" ? "system" : readTheme();

function apply() {
  if (typeof document === "undefined" || !document.documentElement?.classList) return;
  document.documentElement.classList.toggle("dark", isDark(pref));
  listeners.forEach((l) => l());
}

export function setTheme(next: ThemePref) {
  pref = next;
  try {
    if (next === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, next);
  } catch { /* the choice lasts for this visit only */ }
  apply();
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  apply();
  media()?.addEventListener("change", () => { if (pref === "system") apply(); });
  // Another tab changed the choice.
  window.addEventListener("storage", (e) => { if (e.key === THEME_KEY) { pref = readTheme(); apply(); } });
  // Paper is white: print (the client report) in the light theme whatever the screen shows.
  window.addEventListener("beforeprint", () => document.documentElement.classList.remove("dark"));
  window.addEventListener("afterprint", apply);
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => `${pref}:${isDark(pref) ? "dark" : "light"}`;

/** The chosen theme and what it shows now (System resolves to light or dark). */
export function useTheme(): { pref: ThemePref; dark: boolean; setTheme: (p: ThemePref) => void } {
  const s = useSyncExternalStore(subscribe, snapshot, () => "system:light");
  const [p, shown] = s.split(":") as [ThemePref, string];
  return { pref: p, dark: shown === "dark", setTheme };
}
