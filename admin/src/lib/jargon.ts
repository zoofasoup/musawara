// Plain-language one-liners for the marketing terms people see on the numbers. The English sentence is also the
// translation key (Indonesian lives in lib/i18n.ts). KpiCard shows one automatically when its label is listed here,
// for the team and the client portal alike. Add a term here, then its sentence to ID.
export const JARGON: Record<string, string> = {
  Spend: "How much money was spent on ads in this period.",
  "Ad spend": "How much money was spent on ads in this period.",
  Leads: "People who wrote to you or left their details because of an ad.",
  CPL: "Cost per lead: ad spend divided by the number of leads.",
  CPA: "Cost per sale: ad spend divided by the number of sales it brought.",
  ROAS: "Sales value for every Rp 1 spent on ads. 3x means Rp 3 of sales for each Rp 1.",
  CTR: "Share of people who saw an ad and clicked it.",
  CPM: "What it costs to show an ad to 1,000 people.",
  Reach: "How many different people saw your ads.",
  Impressions: "How many times your ads were shown, including repeat views by the same person.",
  Frequency: "How many times, on average, each person saw your ads.",
};

/** The plain explanation for a metric name, or undefined when it needs none. */
export function jargonFor(label: string | undefined | null): string | undefined {
  if (!label) return undefined;
  return Object.prototype.hasOwnProperty.call(JARGON, label) ? JARGON[label] : undefined;
}
