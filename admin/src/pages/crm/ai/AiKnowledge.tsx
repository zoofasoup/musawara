// AI knowledge base: the articles and images the agent answers from. Sample content only.
import { PageHeader } from "../../../components/PageHeader";
import { KnowledgeList } from "./CrmAi";

export function AiKnowledge() {
  return (
    <div className="min-h-0 space-y-4 overflow-y-auto">
      <PageHeader title="Knowledge base" subtitle="Articles and images the agent answers from. Sample screens." />
      <KnowledgeList />
    </div>
  );
}
