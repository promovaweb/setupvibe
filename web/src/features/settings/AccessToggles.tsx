/**
 * The two access switches (spec 0033, FR-011): the API and the Docker
 * socket. A click never changes anything by itself: it opens a confirmation
 * that says the consequence, and only the confirmed change is sent. The
 * sidebar and the secrets follow the answer without a reload.
 */
import { useState } from "react";
import { AlertDialog } from "../../components/ui/dialog.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { ApiError, api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { SettingsView } from "../../lib/types.ts";

type Access = "api" | "docker";

export function AccessToggles({ settings, onChange }: { settings: SettingsView; onChange(next: SettingsView): void }) {
  const { t } = useI18n();
  const [asking, setAsking] = useState<Access>();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [failure, setFailure] = useState("");
  const value = { api: settings.apiEnabled, docker: settings.dockerEnabled };

  const confirm = async () => {
    if (!asking) return;
    const next = !value[asking];
    setBusy(true);
    setFailure("");
    try {
      onChange(await api.patchSettings(asking === "api" ? { apiEnabled: next } : { dockerEnabled: next }));
      setDone(t(`settings.${asking}${next ? "Enabled" : "Disabled"}`));
    } catch (caught) {
      if (!(caught instanceof ApiError && caught.status === 401)) setFailure(t("settings.saveError"));
    } finally {
      setBusy(false);
      setAsking(undefined);
    }
  };

  const ask = (access: Access) => () => {
    setDone("");
    setAsking(access);
  };
  const turn = asking ? (value[asking] ? "Off" : "On") : "On";
  return (
    <div className="flex flex-col gap-4">
      <SwitchRow icon={conceptIcon("apiAccess")} label={t("settings.api")} help={t("settings.apiHelp")} stateText={t(value.api ? "settings.on" : "settings.off")} checked={value.api} onCheckedChange={ask("api")} />
      <SwitchRow icon={conceptIcon("docker")} label={t("settings.docker")} help={t("settings.dockerHelp")} stateText={t(value.docker ? "settings.on" : "settings.off")} checked={value.docker} onCheckedChange={ask("docker")} />
      {settings.dockerEnabled && settings.docker && !settings.docker.socketAccessible ? <p className="text-sm text-warn">{settings.docker.hint ?? t("settings.dockerUnreachable")}</p> : null}
      {done ? (
        <p role="status" className="text-sm text-ok">
          {done}
        </p>
      ) : failure ? (
        <p role="alert" className="text-sm text-error">
          {failure}
        </p>
      ) : null}
      {asking ? (
        <AlertDialog
          title={t(`settings.${asking}${turn}.title`)}
          body={t(`settings.${asking}${turn}.body`)}
          confirmLabel={t("settings.confirm")}
          cancelLabel={t("settings.cancel")}
          destructive={turn === "Off"}
          busy={busy}
          onConfirm={() => void confirm()}
          onCancel={() => setAsking(undefined)}
        />
      ) : null}
    </div>
  );
}
