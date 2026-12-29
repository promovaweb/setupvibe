/**
 * Form to test and store a Tailscale OAuth client or API token (spec 0117, T040).
 *
 * The credential value is kept only in masked state while editing, sent
 * exclusively through `onSubmit` to `POST /api/v1/tailscale/credential`, and
 * wiped immediately after a successful submit, on cancel, and on unmount.
 */
import { useEffect, useId, useRef, useState } from "react";
import { ExternalLink, Eye, EyeOff, KeyRound, ShieldCheck, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "../ui/alert.tsx";
import { Button } from "../ui/button.tsx";
import { Field, Input } from "../ui/field.tsx";
import { Panel, PanelHeader, Segmented } from "../ui/misc.tsx";
import { SwitchRow } from "../ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { TailscaleCredentialConnectRequest, TailscaleCredentialKind } from "../../lib/types.ts";
import "../../modules/tailscale/network-messages.ts";

const CREDENTIAL_LINE = /^[^\s\u0000-\u001f\u007f]{1,512}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CONSOLE_URL = {
  oauth: "https://console.tailscale.com/admin/settings/trust-credentials",
  "api-token": "https://console.tailscale.com/admin/settings/keys",
} as const;

export interface CredentialFormProps {
  hasExisting?: boolean;
  busy?: boolean;
  error?: string;
  fieldError?: { field?: string; message?: string };
  onSubmit: (request: TailscaleCredentialConnectRequest) => Promise<boolean>;
  onCancel?: () => void;
}

export function CredentialForm({ hasExisting = false, busy = false, error, fieldError, onSubmit, onCancel }: CredentialFormProps) {
  const { t } = useI18n();
  const stepsId = useId();
  const formId = useId();
  const [kind, setKind] = useState<TailscaleCredentialKind>("oauth");
  const [clientId, setClientId] = useState("");
  const [secret, setSecret] = useState("");
  const [expires, setExpires] = useState("");
  const [replace, setReplace] = useState(hasExisting);
  const [showSecret, setShowSecret] = useState(false);
  const [errors, setErrors] = useState<{ clientId?: string; secret?: string; expires?: string }>({});

  const clientIdRef = useRef<HTMLInputElement>(null);
  const secretRef = useRef<HTMLInputElement>(null);
  const expiresRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setReplace(hasExisting);
  }, [hasExisting]);

  // Surface server-side field errors next to the matching input.
  useEffect(() => {
    if (!fieldError?.field || !fieldError.message) return;
    if (fieldError.field === "clientId" || fieldError.field === "secret" || fieldError.field === "expires") {
      setErrors((prev) => ({ ...prev, [fieldError.field!]: fieldError.message }));
    }
  }, [fieldError]);

  // Wipe credential fields from memory when leaving the form.
  useEffect(() => {
    return () => {
      setClientId("");
      setSecret("");
    };
  }, []);

  const wipe = () => {
    setClientId("");
    setSecret("");
    setShowSecret(false);
  };

  const validate = (): boolean => {
    const next: { clientId?: string; secret?: string; expires?: string } = {};
    if (kind === "oauth") {
      const trimmedId = clientId.trim();
      if (!trimmedId) next.clientId = t("tsn.connect.clientIdRequired");
      else if (!CREDENTIAL_LINE.test(trimmedId)) next.clientId = t("tsn.connect.invalidFormat");
    }
    if (!secret) next.secret = t("tsn.connect.secretRequired");
    else if (!CREDENTIAL_LINE.test(secret)) next.secret = t("tsn.connect.invalidFormat");
    if (kind === "api-token") {
      const trimmedExp = expires.trim();
      if (!trimmedExp || !DATE_RE.test(trimmedExp)) next.expires = t("tsn.connect.expiresRequired");
    }
    setErrors(next);
    if (next.clientId) clientIdRef.current?.focus();
    else if (next.secret) secretRef.current?.focus();
    else if (next.expires) expiresRef.current?.focus();
    return Object.keys(next).length === 0;
  };

  const send = async (dryRun: boolean) => {
    if (!validate()) return;
    const payload: TailscaleCredentialConnectRequest =
      kind === "oauth"
        ? {
            kind: "oauth",
            clientId: clientId.trim(),
            secret,
            ...(replace ? { replace: true } : {}),
            dryRun,
          }
        : {
            kind: "api-token",
            secret,
            expires: expires.trim(),
            ...(replace ? { replace: true } : {}),
            dryRun,
          };
    const ok = await onSubmit(payload);
    if (ok && !dryRun) wipe();
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void send(false);
  };

  const handleCancel = () => {
    wipe();
    onCancel?.();
  };

  return (
    <div data-layout="fluid" className="grid gap-gutter xl:grid-cols-12">
      <div className="xl:col-span-5">
        <Panel aria-labelledby={stepsId}>
          <PanelHeader id={stepsId} title={t("tsn.connect.stepsTitle")} icon={ShieldCheck} />
          <div className="flex flex-col gap-4 p-4">
            <ol className="flex list-decimal flex-col gap-2.5 pl-5 text-sm text-ink-2">
              <li>{t("tsn.connect.step1")}</li>
              <li>{t("tsn.connect.step2")}</li>
              <li>{t("tsn.connect.step3")}</li>
            </ol>
            <div>
              <Button variant="outline" asChild>
                <a href={CONSOLE_URL[kind]} target="_blank" rel="noreferrer">
                  <ExternalLink size={15} aria-hidden="true" />
                  {t("tsn.connect.openConsole")}
                </a>
              </Button>
            </div>
          </div>
        </Panel>
      </div>

      <div className="xl:col-span-7">
        <Panel aria-labelledby={formId}>
          <PanelHeader id={formId} title={t("tsn.connect.title")} icon={KeyRound} />
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-4" noValidate>
            {error ? (
              <Alert variant="warning" role="alert">
                <AlertDescription className="flex items-start gap-2">
                  <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{t("tsn.connect.kindLabel")}</span>
              <Segmented
                label={t("tsn.connect.kindLabel")}
                value={kind}
                onChange={(next) => {
                  setKind(next);
                  setErrors({});
                }}
                options={[
                  { value: "oauth", label: t("tsn.connect.oauthOption") },
                  { value: "api-token", label: t("tsn.connect.tokenOption") },
                ]}
              />
            </div>

            {kind === "oauth" ? (
              <Field label={t("tsn.connect.clientId")} help={t("tsn.connect.clientIdHelp")} error={errors.clientId}>
                {(props) => (
                  <Input
                    {...props}
                    ref={clientIdRef}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={clientId}
                    onChange={(event) => {
                      setClientId(event.target.value);
                      if (errors.clientId) setErrors((prev) => ({ ...prev, clientId: undefined }));
                    }}
                  />
                )}
              </Field>
            ) : null}

            <Field
              label={kind === "oauth" ? t("tsn.connect.clientSecret") : t("tsn.connect.tokenLabel")}
              help={kind === "oauth" ? t("tsn.connect.clientSecretHelp") : t("tsn.connect.tokenHelp")}
              error={errors.secret}
              aside={
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  aria-pressed={showSecret}
                  onClick={() => setShowSecret((prev) => !prev)}
                >
                  {showSecret ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                  {showSecret ? t("tsn.connect.hide") : t("tsn.connect.show")}
                </Button>
              }
            >
              {(props) => (
                <Input
                  {...props}
                  ref={secretRef}
                  type={showSecret ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  value={secret}
                  onChange={(event) => {
                    setSecret(event.target.value);
                    if (errors.secret) setErrors((prev) => ({ ...prev, secret: undefined }));
                  }}
                />
              )}
            </Field>

            {kind === "api-token" ? (
              <Field label={t("tsn.connect.expiresLabel")} help={t("tsn.connect.expiresHelp")} error={errors.expires}>
                {(props) => (
                  <Input
                    {...props}
                    ref={expiresRef}
                    type="text"
                    inputMode="numeric"
                    placeholder="2027-02-01"
                    autoComplete="off"
                    value={expires}
                    onChange={(event) => {
                      setExpires(event.target.value);
                      if (errors.expires) setErrors((prev) => ({ ...prev, expires: undefined }));
                    }}
                  />
                )}
              </Field>
            ) : null}

            {hasExisting ? (
              <SwitchRow
                label={t("tsn.connect.replaceLabel")}
                help={t("tsn.connect.replaceHelp")}
                checked={replace}
                onCheckedChange={setReplace}
              />
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Button type="submit" variant="primary" busy={busy} disabled={busy}>
                <KeyRound size={16} aria-hidden="true" />
                {t("tsn.connect.submit")}
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => void send(true)}>
                {t("tsn.connect.testOnly")}
              </Button>
              {onCancel ? (
                <Button type="button" variant="ghost" disabled={busy} onClick={handleCancel}>
                  {t("tsn.connect.cancel")}
                </Button>
              ) : null}
            </div>
          </form>
        </Panel>
      </div>
    </div>
  );
}
