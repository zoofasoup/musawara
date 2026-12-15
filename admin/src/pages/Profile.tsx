// Your own account: name, password, sign out. Same page for the team and for clients.
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { api } from "../lib/api";
import { RolePill } from "../lib/roles";
import { SecurityCard } from "../components/SecurityCard";
import { useAuth } from "../context/AuthContext";
import { Avatar } from "../components/Avatar";
import { PageHeader } from "../components/PageHeader";
import { Btn, Panel, Pill, useNotify } from "../components/kit";
import { FormField as Field } from "../components/FormField";
import { CRM_ONLY } from "../lib/product";
import { T } from "../context/LangContext";
import { Segmented } from "../components/Segmented";
import { useTheme, type ThemePref } from "../lib/theme";
import { BackgroundPicker } from "../components/BackgroundPicker";
import type { BlurLevel, BlurStyle } from "../lib/theme";

export function Profile() {
  const { user, client, setSession, logout } = useAuth();
  const { notify, node } = useNotify();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.name ?? "");
  const [savingName, setSavingName] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", again: "" });
  const [savingPw, setSavingPw] = useState(false);
  const theme = useTheme();
  if (!user) return null;

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    setSavingName(true);
    try {
      const d = await api<{ user: typeof user }>("/auth/profile", { method: "PATCH", body: { name } });
      setSession(d.user, client);
      setName(d.user.name);
      notify("Name saved.");
    } catch (err: any) {
      notify(err.message, "err");
    } finally {
      setSavingName(false);
    }
  };

  const mismatch = pw.again !== "" && pw.next !== pw.again;
  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    setSavingPw(true);
    try {
      await api("/auth/password", { method: "POST", body: { current: pw.current, next: pw.next } });
      setPw({ current: "", next: "", again: "" });
      notify("Password changed.");
    } catch (err: any) {
      notify(err.message, "err");
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {node}
      <PageHeader title="My account" subtitle="Only for you: your sign-in, security and how the app looks on your screen. Nobody else sees these." />

      <Panel className="flex items-center gap-4 p-5">
        <Avatar name={user.name} size={56} />
        <div className="min-w-0">
          <p className="truncate text-base font-medium text-ink">{user.name}</p>
          <p className="truncate text-sm text-ink2">{user.email}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            <RolePill role={user.role === "admin" ? user.staff_role : user.client_role} />
            {client && <Pill>{client.name}</Pill>}
          </div>
        </div>
      </Panel>

      <Panel className="space-y-3 p-5">
        <div>
          <h2 className="text-sm font-semibold text-ink"><T>Appearance</T></h2>
          <p className="mt-1 text-xs text-muted"><T>System follows the light or dark setting of this device. Saved in this browser.</T></p>
        </div>
        <Segmented<ThemePref>
          label="Theme"
          value={theme.pref}
          onChange={theme.setTheme}
          options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }]}
        />
        <BackgroundPicker mode="light" value={theme.bg.light} onChange={(id) => theme.setBg("light", id)} />
        <BackgroundPicker mode="dark" value={theme.bg.dark} onChange={(id) => theme.setBg("dark", id)} />
        <div className="space-y-2">
          <p className="text-xs font-medium text-ink2"><T>Background blur</T></p>
          {theme.bg[theme.dark ? "dark" : "light"] === "none" ? (
            <p className="text-xs text-muted"><T>Pick a picture to adjust its blur.</T></p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Segmented<BlurLevel>
                label="Background blur"
                value={theme.blur.level}
                onChange={(level) => theme.setBlur(level)}
                options={[{ value: "off", label: "Off" }, { value: "soft", label: "Soft" }, { value: "medium", label: "Medium" }, { value: "deep", label: "Deep" }]}
              />
              {theme.blur.level !== "off" && (
                <Segmented<BlurStyle>
                  label="Blur style"
                  value={theme.blur.style}
                  onChange={(style) => theme.setBlur(theme.blur.level, style)}
                  options={[{ value: "even", label: "Even" }, { value: "gradual", label: "Gradual" }]}
                />
              )}
            </div>
          )}
          {theme.blur.level !== "off" && <p className="text-xs text-muted"><T>Gradual keeps the top sharp and softens toward the bottom.</T></p>}
        </div>
      </Panel>

      <Panel className="p-5">
        <form onSubmit={saveName} className="space-y-3">
          <h2 className="text-sm font-semibold text-ink"><T>Name</T></h2>
          <Field label="Display name">
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
          </Field>
          <p className="text-xs text-muted"><T>Your email and role are set by the team and cannot be changed here.</T></p>
          <Btn tone="primary" type="submit" loading={savingName} disabled={!name.trim() || name.trim() === user.name}>Save name</Btn>
        </form>
      </Panel>

      <SecurityCard />

      <Panel className="p-5">
        <form onSubmit={savePassword} className="space-y-3">
          <h2 className="text-sm font-semibold text-ink"><T>Password</T></h2>
          <Field label="Current password">
            <Input type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
          </Field>
          <Field label="New password (8 or more characters)">
            <Input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
          </Field>
          <Field label="New password again">
            <Input type="password" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} autoComplete="new-password" aria-invalid={mismatch} />
          </Field>
          {mismatch && <p className="text-xs text-crit"><T>The two new passwords do not match.</T></p>}
          <Btn tone="secondary" type="submit" loading={savingPw} disabled={!pw.current || pw.next.length < 8 || pw.next !== pw.again}>Change password</Btn>
          <p className="text-xs text-muted"><T>Changing it does not sign out other devices yet.</T></p>
        </form>
      </Panel>

      <Panel className="flex items-center justify-between gap-3 p-5">
        <div>
          <h2 className="text-sm font-semibold text-ink"><T>Sign out</T></h2>
          <p className="text-xs text-muted"><T>End this session on this device.</T></p>
        </div>
        <Btn tone="secondary" onClick={async () => { await logout(); navigate("/login"); }}>Sign out</Btn>
      </Panel>
    </div>
  );
}
