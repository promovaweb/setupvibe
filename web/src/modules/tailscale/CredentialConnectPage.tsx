/**
 * Dedicated page to test and connect a Tailscale credential
 * (`/tailscale/credential/connect`, spec 0117, T040).
 */
import { useState } from "react";
import { ArrowLeft, CheckCircle2, KeyRound } from "lucide-react";
import { Link, useLocation } from "wouter";
import { CredentialForm } from "../../components/tailscale/CredentialForm.tsx";
import { CredentialSummary } from "../../components/tailscale/CredentialSummary.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api, ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { TailscaleCredentialConnectRequest, TailscaleCredentialConnectResult } from "../../lib/types.ts";
import "./network-messages.ts";

export function CredentialConnectPage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const existing = useResource(api.tailscaleCredential, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [fieldError, setFieldError] = useState<{ field?: string; message?: string }>();
  const [result, setResult] = useState<TailscaleCredentialConnectResult>();

  const handleSubmit = async (request: TailscaleCredentialConnectRequest): Promise<boolean> => {
    setBusy(true);
    setError(undefined);
    setFieldError(undefined);
    try {
      const answered = await api.connectTailscaleCredential(request);
      setResult(answered);
      return true;
    } catch (err) {
      if (err instanceof ApiError) {
        const field = typeof err.details?.field === "string" ? err.details.field : undefined;
        if (field && (field === "clientId" || field === "secret" || field === "expires")) {
          setFieldError({ field, message: err.message });
        } else {
          setError(err.message);
        }
      } else {
        setError(t("tsn.connect.errorFallback"));
      }
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={t("tsn.connect.title")}
        description={t("tsn.connect.sub")}
        icon={KeyRound}
        actions={
          <Button variant="outline" asChild>
            <Link href="/tailscale/credential">
              <ArrowLeft size={16} aria-hidden="true" />
              {t("tsn.back")}
            </Link>
          </Button>
        }
      />

      {result ? (
        <div style={enter(1)} className="enter-rise flex flex-col gap-4">
          <Alert role="status">
            <AlertDescription className="flex flex-col gap-2">
              <span className="flex items-center gap-2 font-medium text-ok">
                <CheckCircle2 size={16} aria-hidden="true" className="shrink-0" />
                {result.saved ? t("tsn.connect.savedTitle") : t("tsn.connect.testedTitle")}
              </span>
              <span className="text-sm text-ink-2">
                {t(result.saved ? "tsn.connect.savedBody" : "tsn.connect.testedBody", {
                  tailnet: result.tailnet,
                  count: result.devices,
                })}
              </span>
              {result.warnings.map((warning) => (
                <span key={warning} className="text-sm text-warn">
                  {warning}
                </span>
              ))}
            </AlertDescription>
          </Alert>

          <CredentialSummary
            credential={{
              configured: true,
              kind: result.kind,
              tailnet: result.tailnet,
              scopes: result.scopes,
              expiresAt: result.expiresAt,
            }}
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" asChild>
              <Link href="/tailscale/credential">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("tsn.connect.backToCred")}
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div style={enter(1)} className="enter-rise">
          <CredentialForm
            hasExisting={Boolean(existing.data?.configured)}
            busy={busy}
            error={error}
            fieldError={fieldError}
            onSubmit={handleSubmit}
            onCancel={() => navigate("/tailscale/credential")}
          />
        </div>
      )}
    </>
  );
}
