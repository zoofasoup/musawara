// Brand tab of a client (audit PR 12): one place for what we know about the brand. Guide = brand knowledge (everyone who
// can open the client), Files = the asset library that approvals send (team with the content feature). `?tab=files`
// opens Files; the old /c/:id/assets and /assets addresses land there.

import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../components/PageHeader";
import { Segmented } from "../components/Segmented";
import { useAuth } from "../context/AuthContext";
import { useCan } from "../lib/can";
import { BrandKnowledge } from "./BrandKnowledge";
import { Assets } from "./Assets";

type View = "guide" | "files";

export function Brand({ clientId }: { clientId: number }) {
  const { user } = useAuth();
  const can = useCan();
  const files = user?.role === "admin" && can("content");
  const [params, setParams] = useSearchParams();
  const view: View = files && params.get("tab") === "files" ? "files" : "guide";
  const pick = (v: View) => setParams((p) => {
    if (v === "files") p.set("tab", "files");
    else p.delete("tab");
    return p;
  }, { replace: true });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Brand"
        subtitle={view === "files" ? "Files the team sends to the client for approval." : "What we know about this brand: voice, look, products and rules."}
        actions={files && <Segmented label="Brand view" value={view} onChange={pick} options={[{ value: "guide", label: "Guide" }, { value: "files", label: "Files" }]} />}
      />
      {view === "files" ? <Assets clientId={clientId} embedded /> : <BrandKnowledge clientId={clientId} />}
    </div>
  );
}
