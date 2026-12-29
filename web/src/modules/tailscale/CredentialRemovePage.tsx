/**
 * Dedicated page to remove the stored Tailscale credential
 * (`/tailscale/credential/remove`, spec 0117, T040).
 *
 * Requires typing the exact tailnet name (or `tailscale` when unknown) and
 * reminds the operator to revoke the credential in the Tailscale admin console.
 */
import { useState } from "react";
import { ArrowLeft, ExternalLink, KeyRound, Trash2, TriangleAlert } from "lucide-react";
import { Link, useLocation } from "wouter";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import "./network-messages.ts";

const DEFAULT_CONSOLE = "https://console.tailscale.com/admin/settings/trust-credentials";

export function CredentialRemovePage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const data = useResource(api.tailscaleCredential, []);
  const [typed, setTyped] = useState("");
  const [ask, setAsk] = useState<OperationAsk>();
  const credential = data.data;
  const expectedName = credential?.tailnet?.trim() || "tailscale";
  const matches = typed.trim() === expectedName;

  const startRemove = (event: React.FormEvent) => {
    event.preventDefault();
    if (!matches) return;
    setAsk({
      title: t("tsn.removeCred.title"),
      destructive: true,
      request: {
        command: ["tailscale", "credential", "remove"],
        args: [],
        options: { "confirm-name": expectedName },
      },
      done: t("tsn.removeCred.done"),
    });
  };

  return (
    <>
      <PageHeader
        title={t("tsn.removeCred.title")}
        description={t("tsn.removeCred.sub")}
        icon={Trash2}
        actions={
          <Button variant="outline" asChild>
            <Link href="/tailscale/credential">
              <ArrowLeft size={16} aria-hidden="true" />
              {t("tsn.back")}
            </Link>
          </Button>
        }
      />

      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={!!credential}
        skeleton={<Skeleton className="h-44 w-full" />}
        error={t("tsn.cred.error")}
        onRetry={data.reload}
        empty={!!credential && !credential.configured}
        whenEmpty={
          <EmptyNote
            className="max-w-none"
            icon={KeyRound}
            title={t("tsn.cred.emptyTitle")}
            body={t("tsn.cred.emptyBody")}
            action={
              <Button variant="primary" asChild>
                <Link href="/tailscale/credential/connect">
                  <KeyRound size={16} aria-hidden="true" />
                  {t("tsn.cred.connect")}
                </Link>
              </Button>
            }
          />
        }
      >
        <div style={enter(1)} className="enter-rise max-w-xl">
          <Panel aria-labelledby="sv-tsn-remove-cred">
            <PanelHeader id="sv-tsn-remove-cred" title={t("tsn.removeCred.title")} icon={Trash2} />
            <form onSubmit={startRemove} className="flex flex-col gap-4 p-4">
              <Alert variant="warning" role="status">
                <AlertDescription className="flex items-start gap-2">
                  <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>{t("tsn.removeCred.revokeNotice")}</span>
                </AlertDescription>
              </Alert>

              <div>
                <Button variant="outline" asChild>
                  <a href={credential?.page || DEFAULT_CONSOLE} target="_blank" rel="noreferrer">
                    <ExternalLink size={15} aria-hidden="true" />
                    {t("tsn.removeCred.openConsole")}
                  </a>
                </Button>
              </div>

              <Field
                label={t("tsn.removeCred.confirmLabel", { name: expectedName })}
                help={t("tsn.removeCred.confirmHelp")}
              >
                {(props) => (
                  <Input
                    {...props}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                  />
                )}
              </Field>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" variant="danger" disabled={!matches}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("tsn.removeCred.button")}
                </Button>
                <Button type="button" variant="ghost" asChild>
                  <Link href="/tailscale/credential">{t("tsn.connect.cancel")}</Link>
                </Button>
              </div>
            </form>
          </Panel>
        </div>
      </RegionState>

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed, view) => {
            setAsk(undefined);
            if (changed && view?.status === "succeeded") navigate("/tailscale/credential");
          }}
        />
      ) : null}
    </>
  );
}
