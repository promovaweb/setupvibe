/**
 * Dedicated page to remove a machine from the tailnet
 * (`/tailscale/network/devices/:id/remove`, spec 0117, T041, AC-028).
 *
 * Requires typing the exact machine name. Refuses removing this machine
 * (`self: true`) with an explanation and the `tailscale logout` command.
 */
import { useState } from "react";
import { ArrowLeft, KeyRound, Network, ShieldAlert, Trash2, TriangleAlert } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useApp } from "../../app/state.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { CliCommandCard } from "../../components/tailscale/CliCommandCard.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import "./network-messages.ts";

export function NetworkDeviceRemovePage() {
  const { t } = useI18n();
  const { system } = useApp();
  const [, navigate] = useLocation();
  const { id: rawId } = useParams<{ id: string }>();
  const id = decodeSegment(rawId);
  const data = useResource(() => api.tailscaleNetworkDevice(id), [id]);
  const [typed, setTyped] = useState("");
  const [ask, setAsk] = useState<OperationAsk>();

  const payload = data.data;
  const device = payload?.device;
  const matches = Boolean(device && !device.self && typed.trim() === device.name);
  const edition = system?.edition || "server";

  const startRemove = (event: React.FormEvent) => {
    event.preventDefault();
    if (!device || !matches) return;
    setAsk({
      title: t("tsn.dev.removeTitle"),
      destructive: true,
      request: {
        command: ["tailscale", "device", "remove"],
        args: [device.id],
        options: { "confirm-name": device.name },
      },
      done: t("tsn.dev.removeDone"),
    });
  };

  return (
    <>
      <PageHeader
        title={t("tsn.dev.removeTitle")}
        description={t("tsn.dev.removeSub")}
        icon={Trash2}
        actions={
          <Button variant="outline" asChild>
            <Link href={`/tailscale/network/devices/${encodeURIComponent(id)}`}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("tsn.back")}
            </Link>
          </Button>
        }
      />

      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={!!payload}
        skeleton={<Skeleton className="h-44 w-full" />}
        error={t("tsn.dev.error")}
        onRetry={data.reload}
      >
        {payload && !payload.available ? (
          <EmptyNote
            className="max-w-none"
            icon={payload.scope ? ShieldAlert : KeyRound}
            title={t("tsn.net.unavailableTitle")}
            body={payload.scope ? `${t("tsn.net.missingScope", { scope: payload.scope })} ${payload.reason ?? ""}`.trim() : (payload.reason ?? t("tsn.cred.emptyBody"))}
            action={
              <Button variant="primary" asChild>
                <Link href="/tailscale/credential/connect">
                  <KeyRound size={16} aria-hidden="true" />
                  {t("tsn.cred.connect")}
                </Link>
              </Button>
            }
          />
        ) : !device ? (
          <EmptyNote
            className="max-w-none"
            icon={Network}
            title={t("tsn.dev.notFound")}
            body={t("tsn.dev.notFoundWhy", { id })}
            action={
              <Button variant="primary" asChild>
                <Link href="/tailscale/network">
                  <ArrowLeft size={16} aria-hidden="true" />
                  {t("tsn.back")}
                </Link>
              </Button>
            }
          />
        ) : device.self ? (
          <div style={enter(1)} className="enter-rise flex max-w-xl flex-col gap-4">
            <Alert variant="warning" role="alert">
              <AlertDescription className="flex items-start gap-2">
                <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <div className="flex flex-col gap-1">
                  <span className="font-medium text-ink">{t("tsn.dev.selfBlockedTitle")}</span>
                  <span>{t("tsn.dev.selfBlockedBody")}</span>
                </div>
              </AlertDescription>
            </Alert>
            <CliCommandCard
              title={t("tsn.dev.selfLogoutTitle")}
              command={`setupvibe ${edition} tailscale logout`}
            />
          </div>
        ) : (
          <div style={enter(1)} className="enter-rise max-w-xl">
            <Panel aria-labelledby="sv-tsn-remove-dev">
              <PanelHeader id="sv-tsn-remove-dev" title={device.name} icon={Trash2} />
              <form onSubmit={startRemove} className="flex flex-col gap-4 p-4">
                <p className="text-sm text-ink-2">{t("tsn.dev.removeSub")}</p>

                <Field
                  label={t("tsn.dev.removeConfirmLabel", { name: device.name })}
                  help={t("tsn.dev.removeConfirmHelp")}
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
                    {t("tsn.dev.remove")}
                  </Button>
                  <Button type="button" variant="ghost" asChild>
                    <Link href={`/tailscale/network/devices/${encodeURIComponent(device.id)}`}>
                      {t("tsn.connect.cancel")}
                    </Link>
                  </Button>
                </div>
              </form>
            </Panel>
          </div>
        )}
      </RegionState>

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed, view) => {
            setAsk(undefined);
            if (changed && view?.status === "succeeded") navigate("/tailscale/network");
          }}
        />
      ) : null}
    </>
  );
}
