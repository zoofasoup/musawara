// The document of one project page: loads it, hands it to the block editor (loaded only when this renders) and saves with the
// version it started from. A save refused because someone else saved first asks for a reload instead of overwriting.
import { lazy, Suspense, useRef } from "react";
import { api, ApiError, useApi } from "../../lib/api";
import { useT } from "../../context/LangContext";
import { CardSkeleton, ErrorState } from "../ui";
import { Callout } from "../Callout";
import type { Options } from "../../pages/projects/shared";

const BlockEditor = lazy(() => import("./index"));

type PageData = { page: { id: number }; document: { body: unknown[]; version: number } };

/** The document at `path` (/admin/pages/project/:id or /admin/pages/task/:id). */
export function PageDocument({ path, label, placeholder, hint = true }: { path: string; label: string; placeholder: string; hint?: boolean }) {
  const t = useT();
  const data = useApi<PageData>(path);
  const options = useApi<Options>("/admin/plan/projects/options");
  const version = useRef<number | null>(null);
  if (data.error) return <ErrorState message={data.error} onRetry={data.reload} />;
  if (!data.data) return <CardSkeleton />;
  const { page, document } = data.data;
  if (version.current === null) version.current = document.version;

  const save = async (body: unknown[]) => {
    try {
      const r = await api<{ version: number }>(`/admin/pages/${page.id}/document`, { method: "PUT", body: { body, version: version.current } });
      version.current = r.version;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        version.current = e.data?.version ?? version.current;
        data.reload();
      }
      throw e;
    }
  };
  return (
    <Suspense fallback={<CardSkeleton />}>
      <BlockEditor key={`${page.id}`} value={document.body} onSave={save} people={options.data?.owners} label={t(label)} placeholder={t(placeholder)} />
      {hint && <Callout tone="neutral" compact>{t("Everyone with access to this brand edits the same page. If someone saved first, reload to see their changes.")}</Callout>}
    </Suspense>
  );
}

export const ProjectDocument = ({ projectId }: { projectId: number }) => (
  <PageDocument path={`/admin/pages/project/${projectId}`} label="Project page" placeholder="Write the project notes…" />
);
export const TaskDocument = ({ taskId }: { taskId: number }) => (
  <PageDocument path={`/admin/pages/task/${taskId}`} label="Task notes" placeholder="Notes, steps, links…" hint={false} />
);
