// AI agents: the list. One agent per number for now; opening it shows its tabs (AgentPage). Sample content only.
import { Link } from "react-router-dom";
import { Pill, RowList } from "../../../components/kit";
import { PageHeader } from "../../../components/PageHeader";
import { useT } from "../../../context/LangContext";
import { VERSIONS } from "./aiSample";

export function AiAgents() {
  const t = useT();
  return (
    <div className="min-h-0 space-y-4 overflow-y-auto">
      <PageHeader title="AI agents" subtitle="One agent answers the chats of this number. Sample screens: nothing here is connected yet." />
      <RowList>
        <li>
          <Link to="/crm/ai/agents/default" className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-surface3">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{t("Default agent")}</span>
              <span className="block truncate text-xs text-muted">{t("Answers customer chats in 8 inboxes")}</span>
            </span>
            <Pill tone="good" dot>{VERSIONS.live}</Pill>
          </Link>
        </li>
      </RowList>
    </div>
  );
}
