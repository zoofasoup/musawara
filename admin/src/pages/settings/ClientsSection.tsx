import { Input } from "@/components/ui/input";
import { useT, T } from "../../context/LangContext";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api, type useApi } from "../../lib/api";
import { ClientAvatar } from "../../components/Layout";
import { fmtDigits } from "../../lib/format";
import { Icon } from "../../components/icons";
import { CardSkeleton, ErrorState } from "../../components/ui";
import { Btn, ConfirmBtn, Empty, Panel, Pill, Section, type Notify } from "../../components/kit";

/** Center-crop to a 192px square JPEG data URL (white behind transparent PNGs). */
async function photoToDataUrl(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 192, 192);
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 192, 192);
  return canvas.toDataURL("image/jpeg", 0.88);
}

type ClientsState = ReturnType<typeof useApi<{ clients: any[] }>>;

function TargetCpa({ c, reload, notify }: { c: any; reload: () => void; notify: Notify }) {
  const t = useT();
  const saved = c.target_cpa ? String(Math.round(c.target_cpa)) : "";
  const [v, setV] = useState(saved);
  const changed = v !== saved;
  const save = async () => {
    const n = v ? Number(v) : null;
    try {
      await api(`/admin/clients/${c.id}`, { method: "PUT", body: { target_cpa: n } });
      reload();
      notify(n ? `Target CPA set to Rp ${n.toLocaleString("id-ID")}.` : "Target CPA cleared.");
    } catch (e: any) {
      notify(e.message, "err");
    }
  };
  return (
    <div className="mt-2 flex items-center gap-2">
      <label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted">
        <span className="shrink-0">Target CPA</span>
        <span className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted">Rp</span>
          <Input
            value={fmtDigits(v)}
            onChange={(e) => setV(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            placeholder="not set"
            aria-label={`${t("Target CPA for")} ${c.name}`}
            className="pl-9 text-right"
          />
        </span>
      </label>
      {changed && <Btn tone="primary" onClick={save}>Save</Btn>}
    </div>
  );
}

/** Gross margin in %: what is left of a sale after the cost of the goods, before ads. The Ringkasan shows profit with it. */
function Margin({ c, reload, notify }: { c: any; reload: () => void; notify: Notify }) {
  const t = useT();
  const saved = c.margin_pct != null ? String(c.margin_pct) : "";
  const [v, setV] = useState(saved);
  const changed = v !== saved;
  const save = async () => {
    const n = v ? Number(v.replace(",", ".")) : null;
    if (n != null && !(n > 0 && n < 100)) return notify("Margin must be above 0 and below 100%.", "err");
    try {
      await api(`/admin/clients/${c.id}`, { method: "PUT", body: { margin_pct: n } });
      reload();
      notify(n ? `Margin set to ${n}%.` : "Margin cleared.");
    } catch (e: any) {
      notify(e.message, "err");
    }
  };
  return (
    <div className="mt-2 flex items-center gap-2">
      <label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted">
        <span className="shrink-0">Margin</span>
        <span className="relative min-w-0 flex-1">
          <Input
            value={v}
            onChange={(e) => setV(e.target.value.replace(/[^\d.,]/g, ""))}
            inputMode="decimal"
            placeholder="not set"
            aria-label={`${t("Gross margin in percent for")} ${c.name}`}
            className="pr-8 text-right"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">%</span>
        </span>
      </label>
      {changed && <Btn tone="primary" onClick={save}>Save</Btn>}
    </div>
  );
}

function ClientCard({ c, reload, notify }: { c: any; reload: () => void; notify: Notify }) {
  const t = useT();
  const setPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      await api(`/admin/clients/${c.id}`, { method: "PUT", body: { logo_url: await photoToDataUrl(file) } });
      reload();
      notify(`Photo updated for ${c.name}.`);
    } catch (err: any) {
      notify(err.message || "Could not use that image", "err");
    }
  };

  return (
    <Panel className="p-3">
      <div className="flex flex-wrap items-center gap-3">
      {/* the avatar itself is the upload target */}
      <label className="group relative inline-flex h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-xl" title="Change photo">
        <ClientAvatar name={c.name} logoUrl={c.logo_url} color={c.brand_color} size={14} />
        <span className="absolute inset-0 flex items-center justify-center bg-scrim/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          <Icon name="camera" className="h-5 w-5" />
        </span>
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label={`${t("Change photo for")} ${c.name}`} onChange={(e) => { setPhoto(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      <div className="min-w-0 flex-1 basis-32">
        <p className="truncate text-sm font-medium text-ink">{c.name}</p>
        <div className="mt-1 flex flex-wrap gap-1">
          <Pill icon="chart">{c.account_count} account{c.account_count === 1 ? "" : "s"}</Pill>
          <Pill icon="users">{c.user_count} user{c.user_count === 1 ? "" : "s"}</Pill>
        </div>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <Btn icon="sliders" render={<Link to={`/c/${c.id}/setup`} />} nativeButton={false}>Setup</Btn>
        {c.logo_url && (
          <Btn
            tone="ghost"
            onClick={async () => {
              await api(`/admin/clients/${c.id}`, { method: "PUT", body: { logo_url: "" } });
              reload();
            }}
          >
            Remove photo
          </Btn>
        )}
        <ConfirmBtn
          label="Delete"
          confirmLabel={c.account_count ? `Delete + ${c.account_count} account${c.account_count === 1 ? "" : "s"}` : "Confirm delete"}
          onConfirm={async () => {
            try {
              await api(`/admin/clients/${c.id}`, { method: "DELETE" });
              reload();
              notify(`${c.name} deleted.`);
            } catch (err: any) {
              notify(err.message, "err");
            }
          }}
        />
      </div>
      </div>
      <TargetCpa c={c} reload={reload} notify={notify} />
      <Margin c={c} reload={reload} notify={notify} />
    </Panel>
  );
}

export function ClientsSection({ state, notify }: { state: ClientsState; notify: Notify }) {
  const { data, loading, error, reload } = state;
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await api("/admin/clients", { method: "POST", body: { name } });
      notify(`${name.trim()} added. Connect its ad accounts next.`);
      setName("");
      setAdding(false);
      reload();
    } catch (err: any) {
      notify(err.message, "err");
    } finally {
      setSaving(false);
    }
  };

  const clients = data?.clients ?? [];
  return (
    <Section
      id="clients"
      step={2}
      done={clients.length > 0}
      icon="building"
      title="Clients"
      hint="Each client gets its own dashboard, share link and logins."
      action={
        <Btn tone={adding ? "ghost" : "secondary"} icon={adding ? undefined : "plus"} onClick={() => setAdding(!adding)}>
          {adding ? "Cancel" : "Add client"}
        </Btn>
      }
    >
      {adding && (
        <form onSubmit={add} className="mb-3 flex gap-2 rounded-xl border border-[var(--accent)]/30 bg-surface p-3">
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Client name, e.g. Musafar Tour & Travel" aria-label="Client name" />
          <Btn type="submit" tone="primary" loading={saving} disabled={!name.trim()}>
            Add
          </Btn>
        </form>
      )}
      {loading ? (
        <CardSkeleton lines={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : clients.length === 0 ? (
        <Empty icon="building" title="No clients yet" hint="Add your first client, then connect its Meta ad accounts." action={<Btn tone="primary" icon="plus" onClick={() => setAdding(true)}>Add client</Btn>} />
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {clients.map((c) => (
            <ClientCard key={c.id} c={c} reload={reload} notify={notify} />
          ))}
        </div>
      )}
    </Section>
  );
}
