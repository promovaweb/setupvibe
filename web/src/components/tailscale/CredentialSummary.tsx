/**
 * Displays metadata and permissions of the stored Tailscale credential without
 * its secret value (spec 0117, T040).
 */
import { CircleAlert, CircleCheck, CircleHelp, KeyRound, ShieldCheck, TriangleAlert } from "lucide-react";
import { Facts } from "../data/DetailPanel.tsx";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { Alert, AlertDescription } from "../ui/alert.tsx";
import { Panel, PanelHeader } from "../ui/misc.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { TailscaleCredentialData, TailscaleScope } from "../../lib/types.ts";
import "../../modules/tailscale/network-messages.ts";

export interface CredentialSummaryProps {
  credential: TailscaleCredentialData;
}

function ScopeIcon({ status }: { status: TailscaleScope["status"] }) {
  if (status === "granted") return <CircleCheck size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-ok" />;
  if (status === "missing") return <CircleAlert size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-error" />;
  return <CircleHelp size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />;
}

export function CredentialSummary({ credential }: CredentialSummaryProps) {
  const { t, language } = useI18n();
  const scopes = credential.scopes ?? [];
  const allGranted = scopes.length > 0 && scopes.every((s) => s.status === "granted");
  const kindLabel = credential.kind === "api-token" ? t("tsn.cred.kindToken") : t("tsn.cred.kindOauth");
  const expiryText = credential.expiresAt ? credential.expiresAt : t("tsn.cred.noExpiry");

  return (
    <div data-layout="fluid" className="grid gap-gutter xl:grid-cols-12">
      {credential.expired && credential.expiresAt ? (
        <div className="xl:col-span-12">
          <Alert variant="warning" role="alert">
            <AlertDescription className="flex items-start gap-2">
              <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>{t("tsn.cred.expired", { date: credential.expiresAt })}</span>
            </AlertDescription>
          </Alert>
        </div>
      ) : credential.expiresSoon && credential.expiresAt ? (
        <div className="xl:col-span-12">
          <Alert variant="warning" role="status">
            <AlertDescription className="flex items-start gap-2">
              <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>{t("tsn.cred.expiresSoon", { date: credential.expiresAt })}</span>
            </AlertDescription>
          </Alert>
        </div>
      ) : null}

      <div className="xl:col-span-5">
        <Panel aria-labelledby="sv-tsn-cred-facts">
          <PanelHeader id="sv-tsn-cred-facts" title={t("tsn.cred.title")} icon={KeyRound} />
          <div className="p-4">
            <Facts
              rows={[
                [t("tsn.cred.kind"), kindLabel],
                [t("tsn.cred.tailnet"), <span className="font-mono text-sm break-all">{credential.tailnet ?? t("tsn.unknownTailnet")}</span>],
                [t("tsn.cred.expiresAt"), <span className="num font-mono text-sm">{expiryText}</span>],
                [t("tsn.cred.savedAt"), credential.savedAt ? dateTime(credential.savedAt, language) : undefined],
                [t("tsn.cred.checkedAt"), credential.checkedAt ? dateTime(credential.checkedAt, language) : undefined],
              ]}
            />
          </div>
        </Panel>
      </div>

      <div className="xl:col-span-7">
        <Panel aria-labelledby="sv-tsn-cred-scopes">
          <PanelHeader id="sv-tsn-cred-scopes" title={t("tsn.cred.scopesTitle")} icon={ShieldCheck} />
          <div className="flex flex-col gap-3 p-4">
            {allGranted ? <p className="text-sm text-ok">{t("tsn.cred.allScopesOk")}</p> : null}
            <ul className="flex flex-col gap-2.5">
              {scopes.map((scope) => {
                const tone = scope.status === "granted" ? "ok" : scope.status === "missing" ? "error" : "off";
                const word =
                  scope.status === "granted"
                    ? t("tsn.cred.scopeGranted")
                    : scope.status === "missing"
                      ? t("tsn.cred.scopeMissing")
                      : t("tsn.cred.scopeUnchecked");
                return (
                  <li key={scope.name} className="flex flex-col gap-1 border-b border-rule pb-2.5 last:border-b-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                    <div className="flex min-w-0 items-start gap-2">
                      <ScopeIcon status={scope.status} />
                      <div className="min-w-0">
                        <p className="font-mono text-sm text-ink break-all">{scope.name}</p>
                        <p className="text-xs text-ink-2">{scope.enables}</p>
                      </div>
                    </div>
                    <div className="shrink-0 pl-6 sm:pl-0">
                      <StatusBadge tone={tone}>{word}</StatusBadge>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </Panel>
      </div>
    </div>
  );
}
