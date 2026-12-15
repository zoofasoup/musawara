// "76 days late" / "Today" / "In 3 days" for a card's target date, in the reader's language. Only while the card is still open.
export type Due = { text: string; late: boolean; days: number };

const DONE = ["Scheduled", "Posted", "Failed"];

/** `today` is the Jakarta day (YYYY-MM-DD), passed in so the answer is testable. */
export function dueLabel(date: string | null | undefined, progress: string, today: string, lang: "en" | "id"): Due | null {
  if (!date || DONE.includes(progress)) return null;
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  const n = Math.abs(days);
  if (days === 0) return { text: lang === "id" ? "Hari ini" : "Today", late: false, days };
  if (lang === "id") return { text: days > 0 ? `${n} hari lagi` : `terlambat ${n} hari`, late: days < 0, days };
  const d = `${n} day${n === 1 ? "" : "s"}`;
  return { text: days > 0 ? `In ${d}` : `${d} late`, late: days < 0, days };
}
