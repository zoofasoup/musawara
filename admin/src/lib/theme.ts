// Light / Dark / System. The choice is remembered in this browser (`ma_theme`, default System) and shown as the `dark`
// class on <html>. index.html sets the class before the first paint with the same rule, so there is no flash; this module
// keeps it in step afterwards (choice changed in Profile, OS switched while on System, printing).
import { useSyncExternalStore } from "react";

export type ThemePref = "light" | "dark" | "system";
export const THEME_KEY = "ma_theme";
/** Background picture behind the frame, chosen per mode: `ma_bg_light` / `ma_bg_dark` = "1" | "2" | "3" (absent = plain). */
export type BgId = "none" | "1" | "2" | "3";
export type Mode = "light" | "dark";
export const BG_KEY: Record<Mode, string> = { light: "ma_bg_light", dark: "ma_bg_dark" };
export const BG_IDS: BgId[] = ["none", "1", "2", "3"];
/** How soft the picture is: off, or one of three depths; "even" blurs all of it, "gradual" keeps the top sharp and softens toward the bottom. */
export type BlurLevel = "off" | "soft" | "medium" | "deep";
export type BlurStyle = "even" | "gradual";
export const BLUR_KEY = "ma_bg_blur";
export const BLUR_STYLE_KEY = "ma_bg_blur_style";
const BLUR_LEVELS: BlurLevel[] = ["off", "soft", "medium", "deep"];
const BG_CLASSES = ["l", "d"].flatMap((m) => ["1", "2", "3"].map((n) => `bg-${m}${n}`));

const media = () => (typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null);

export function readTheme(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function readBg(mode: Mode): BgId {
  try {
    const v = localStorage.getItem(BG_KEY[mode]);
    return v === "1" || v === "2" || v === "3" ? v : "none";
  } catch { return "none"; }
}

export function readBlur(): { level: BlurLevel; style: BlurStyle } {
  try {
    const l = localStorage.getItem(BLUR_KEY) as BlurLevel | null;
    const st = localStorage.getItem(BLUR_STYLE_KEY);
    return { level: l && BLUR_LEVELS.includes(l) ? l : "off", style: st === "gradual" ? "gradual" : "even" };
  } catch { return { level: "off", style: "even" }; }
}

export const isDark = (pref: ThemePref) => pref === "dark" || (pref === "system" && !!media()?.matches);

const listeners = new Set<() => void>();
let pref: ThemePref = typeof window === "undefined" ? "system" : readTheme();
let blur = typeof window === "undefined" ? { level: "off" as BlurLevel, style: "even" as BlurStyle } : readBlur();
let bgs: Record<Mode, BgId> = typeof window === "undefined" ? { light: "none", dark: "none" } : { light: readBg("light"), dark: readBg("dark") };

function apply() {
  if (typeof document === "undefined" || !document.documentElement?.classList) return;
  const dark = isDark(pref);
  const cl = document.documentElement.classList;
  cl.toggle("dark", dark);
  const active = bgs[dark ? "dark" : "light"];
  BG_CLASSES.forEach((c) => cl.remove(c));
  if (active !== "none") cl.add(`bg-${dark ? "d" : "l"}${active}`);
  cl.toggle("has-bg", active !== "none");
  const ds = document.documentElement.dataset;
  if (blur.level === "off") { delete ds.blur; delete ds.blurStyle; } else { ds.blur = blur.level; ds.blurStyle = blur.style; }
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

export function setBg(mode: Mode, id: BgId) {
  bgs = { ...bgs, [mode]: id };
  try { if (id === "none") localStorage.removeItem(BG_KEY[mode]); else localStorage.setItem(BG_KEY[mode], id); } catch { /* this visit only */ }
  apply();
}

export function setBlur(level: BlurLevel, style: BlurStyle = blur.style) {
  blur = { level, style };
  try {
    if (level === "off") localStorage.removeItem(BLUR_KEY); else localStorage.setItem(BLUR_KEY, level);
    if (style === "even") localStorage.removeItem(BLUR_STYLE_KEY); else localStorage.setItem(BLUR_STYLE_KEY, style);
  } catch { /* this visit only */ }
  apply();
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  apply();
  media()?.addEventListener("change", () => { if (pref === "system") apply(); });
  // Another tab changed the choice.
  window.addEventListener("storage", (e) => { if (e.key === THEME_KEY || e.key === BG_KEY.light || e.key === BG_KEY.dark || e.key === BLUR_KEY || e.key === BLUR_STYLE_KEY) { pref = readTheme(); blur = readBlur(); bgs = { light: readBg("light"), dark: readBg("dark") }; apply(); } });
  // Paper is white: print (the client report) in the light theme whatever the screen shows.
  window.addEventListener("beforeprint", () => document.documentElement.classList.remove("dark", "has-bg", ...BG_CLASSES));
  window.addEventListener("afterprint", apply);
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => `${pref}:${isDark(pref) ? "dark" : "light"}:${bgs.light}:${bgs.dark}:${blur.level}:${blur.style}`;

/** The chosen theme and what it shows now (System resolves to light or dark), and the background picked for each mode. */
export function useTheme(): { pref: ThemePref; dark: boolean; bg: Record<Mode, BgId>; blur: { level: BlurLevel; style: BlurStyle }; setTheme: (p: ThemePref) => void; setBg: (m: Mode, id: BgId) => void; setBlur: (level: BlurLevel, style?: BlurStyle) => void } {
  const s = useSyncExternalStore(subscribe, snapshot, () => "system:light:none:none:off:even");
  const [p, shown, l, d, bl, bs] = s.split(":") as [ThemePref, string, BgId, BgId, BlurLevel, BlurStyle];
  return { pref: p, dark: shown === "dark", bg: { light: l, dark: d }, blur: { level: bl, style: bs }, setTheme, setBg, setBlur };
}
