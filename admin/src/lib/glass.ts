// The "liquid glass" material for floating chrome only (phone top bar and tab bar, sheets, popups, the client menu bar).
// Never for content cards: glass sits above the content layer and lets it show through. A bright top edge stands in for
// light catching the rim. Elements using it also carry `data-glass` so index.css can turn it solid for people who ask
// for reduced transparency or more contrast.
export const glassCls =
  "bg-glass/55 backdrop-blur-2xl backdrop-saturate-[1.8] border border-rim/70 " +
  "shadow-[inset_0_1px_0_var(--glass-hi),inset_0_-1px_0_var(--glass-lo),0_10px_34px_rgba(24,24,24,0.14)]";
/** Heavier variant for big surfaces (sheets): more opaque so text stays legible. */
export const glassThickCls =
  "bg-glass/78 backdrop-blur-3xl backdrop-saturate-[1.8] border border-rim/80 " +
  "shadow-[inset_0_1px_0_var(--glass-hi),0_-12px_40px_rgba(24,24,24,0.16)]";
