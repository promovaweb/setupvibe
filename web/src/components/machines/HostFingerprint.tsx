/**
 * SSH host fingerprint confirmation component (spec 0118, T059, AC-037).
 *
 * Displays the scanned SHA256 fingerprint(s) with CopyButton and a Confirm
 * action. When host identity changed, halts with a clear warning and NEVER
 * renders an ignore or override button.
 */
import { ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { CliCommandCard } from "../tailscale/CliCommandCard.tsx";
import { Alert, AlertDescription } from "../ui/alert.tsx";
import { Button } from "../ui/button.tsx";
import { CopyCommand } from "../ui/copy.tsx";
import { Panel, PanelHeader } from "../ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { MachineHostKeyEntry } from "../../lib/types.ts";
import "../../modules/machines/messages.ts";

export interface HostFingerprintProps {
  machineName: string;
  alreadyTrusted?: boolean;
  fingerprint?: string | null;
  keys?: MachineHostKeyEntry[];
  changed?: { message: string; hint?: string | null } | null;
  confirming?: boolean;
  onConfirm?: (fingerprint: string) => void;
  onCancel?: () => void;
}

export function HostFingerprint({
  machineName,
  alreadyTrusted,
  fingerprint,
  keys = [],
  changed,
  confirming,
  onConfirm,
  onCancel,
}: HostFingerprintProps) {
  const { t } = useI18n();

  if (changed) {
    return (
      <div className="flex max-w-2xl flex-col gap-4">
        <Alert variant="warning" role="alert">
          <AlertDescription className="flex items-start gap-2.5">
            <ShieldAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-error" />
            <div className="flex min-w-0 flex-col gap-1">
              <span className="font-medium text-ink">{t("mach.trust.changedTitle")}</span>
              <span>{t("mach.trust.changedBody")}</span>
              {changed.message ? <span className="font-mono text-xs text-ink-2">{changed.message}</span> : null}
            </div>
          </AlertDescription>
        </Alert>
        {changed.hint ? (
          <CliCommandCard title={t("mach.trust.changedHintTitle")} command={changed.hint} />
        ) : null}
      </div>
    );
  }

  if (alreadyTrusted && fingerprint) {
    return (
      <Panel aria-labelledby="sv-mach-trust-already" className="max-w-2xl">
        <PanelHeader id="sv-mach-trust-already" title={t("mach.trust.alreadyTitle")} icon={ShieldCheck} />
        <div className="flex flex-col gap-3 p-4">
          <p className="text-sm text-ink-2">{t("mach.trust.alreadyBody")}</p>
          <CopyCommand command={fingerprint} label={t("mach.detail.fingerprint")} />
        </div>
      </Panel>
    );
  }

  const primaryFp = fingerprint ?? keys[0]?.fingerprint ?? null;

  return (
    <Panel aria-labelledby="sv-mach-trust-panel" className="max-w-2xl">
      <PanelHeader id="sv-mach-trust-panel" title={t("mach.trust.title", { name: machineName })} icon={ShieldCheck} />
      <div className="flex flex-col gap-4 p-4">
        <Alert variant="default" role="status">
          <AlertDescription className="flex items-start gap-2">
            <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>{t("mach.trust.verifyHelp")}</span>
          </AlertDescription>
        </Alert>

        <ul className="flex flex-col gap-2">
          {keys.length > 0
            ? keys.map((k) => (
                <li key={`${k.type}:${k.fingerprint}`} className="flex flex-col gap-1">
                  <span className="font-mono text-xs text-muted">{k.type}</span>
                  <CopyCommand command={k.fingerprint} label={k.type} />
                </li>
              ))
            : primaryFp
              ? (
                <li>
                  <CopyCommand command={primaryFp} label={t("mach.detail.fingerprint")} />
                </li>
                )
              : null}
        </ul>

        <div className="flex flex-wrap items-center gap-2">
          {primaryFp && onConfirm ? (
            <Button
              type="button"
              variant="primary"
              busy={confirming}
              onClick={() => onConfirm(primaryFp)}
            >
              <ShieldCheck size={16} aria-hidden="true" />
              {t("mach.trust.confirmBtn")}
            </Button>
          ) : null}
          {onCancel ? (
            <Button type="button" variant="ghost" onClick={onCancel}>
              {t("mach.cancel")}
            </Button>
          ) : null}
        </div>
      </div>
    </Panel>
  );
}
