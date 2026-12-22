// AI report: who answered this week, what the ads cost, and where the leads stand. Sample numbers (aiSample.ts); stage 2 counts real chats and
// reads spend and pipeline from the existing ads and pipeline data.
import { Nested, Panel, RowList } from "../../../components/kit";
import { PageHeader } from "../../../components/PageHeader";
import { useT } from "../../../context/LangContext";
import { ReportPart } from "./CrmAi";
import { REPORT_MORE } from "./aiSample";

export function AiReport() {
  const t = useT();
  return (
    <div className="min-h-0 space-y-4 overflow-y-auto">
      <PageHeader title="AI report" subtitle="Who answered, what the ads cost and where the leads stand. Sample numbers, not real chats." />
      <ReportPart />
      <section className="space-y-2">
        <h2 className="px-1 text-xs font-semibold text-ink2">{t("Ad spend")}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Nested title="Spent this week"><p className="tnum text-2xl font-semibold text-ink">{REPORT_MORE.spend.total}</p></Nested>
          <Nested title="Leads"><p className="tnum text-2xl font-semibold text-ink">{REPORT_MORE.spend.leads}</p></Nested>
          <Nested title="Cost per lead"><p className="tnum text-2xl font-semibold text-ink">{REPORT_MORE.spend.perLead}</p></Nested>
        </div>
      </section>
      <section className="space-y-2">
        <h2 className="px-1 text-xs font-semibold text-ink2">{t("Pipeline")}</h2>
        <Panel className="p-0">
          <RowList>
            {REPORT_MORE.pipeline.map((p) => (
              <li key={p.stage} className="flex items-center gap-3 px-4 py-3"><span className="min-w-0 flex-1 text-sm text-ink">{t(p.stage)}</span><span className="tnum text-sm text-muted">{p.n}</span></li>
            ))}
          </RowList>
        </Panel>
      </section>
    </div>
  );
}
