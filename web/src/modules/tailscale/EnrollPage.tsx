/**
 * Dedicated page to enroll this machine in the tailnet using the stored
 * credential (`/tailscale/enroll`, spec 0117, T040, AC-015, AC-027).
 *
 * Always sends `--after 5` so the web answer arrives before any tailnet drop,
 * and reads the background result from `GET /api/v1/tailscale/enroll`.
 */
import { useState } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, Laptop, LogIn, RefreshCw, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import "./network-messages.ts";

export function EnrollPage() {
  const { t, language } = useI18n();
  const statusRes = useResource(api.tailscale, []);
  const credRes = useResource(api.tailscaleCredential, []);
  const recordRes = useResource(api.tailscaleEnrollRecord, []);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [addTag, setAddTag] = useState(false);
  const [scheduled, setScheduled] = useState(false);
  const [ask, setAsk] = useState<OperationAsk>();

  const status = statusRes.data;
  const credential = credRes.data;
  const record = recordRes.data;

  const running = status?.state === "Running";
  // The credential knows the tailnet by its DNS suffix; tailnet.name may be the e-mail of the account.
  const currentTailnet = status?.tailnet?.magicDNSSuffix ?? "";
  const credTailnet = credential?.tailnet ?? "";
  const sameTailnet = running && Boolean(currentTailnet) && Boolean(credTailnet) && currentTailnet === credTailnet;
  const hasTag = (status?.self?.tags ?? []).some((tag) => tag.toLowerCase() === "tag:setupvibe");
  const needsDisconnectConfirm = running && (!sameTailnet || (sameTailnet && !hasTag && addTag));
  const alreadyDone = sameTailnet && (hasTag || !addTag);

  const canEnroll = Boolean(credential?.configured) && !credential?.expired && !alreadyDone && (!needsDisconnectConfirm || confirmDisconnect);

  const startEnroll = () => {
    if (!canEnroll) return;
    const options: Record<string, string | true> = { after: "5" };
    if (needsDisconnectConfirm) options["confirm-disconnect"] = true;
    if (sameTailnet && !hasTag && addTag) options.tag = true;
    setAsk({
      title: t("tsn.enroll.title"),
      alert: needsDisconnectConfirm,
      warning: needsDisconnectConfirm ? t("tsn.enroll.disconnectWarn") : undefined,
      request: { command: ["tailscale", "enroll"], args: [], options },
      done: t("tsn.enroll.scheduled"),
    });
  };

  const loading = statusRes.loading || credRes.loading;
  const failed = statusRes.failed || credRes.failed;

  return (
    <>
      <PageHeader
        title={t("tsn.enroll.title")}
        description={t("tsn.enroll.sub")}
        icon={LogIn}
        actions={
          <Button variant="outline" asChild>
            <Link href="/tailscale">
              <ArrowLeft size={16} aria-hidden="true" />
              {t("tsn.back")}
            </Link>
          </Button>
        }
      />

      <RegionState
        loading={loading}
        failed={failed}
        ready={!!status && !!credential}
        skeleton={<Skeleton className="h-48 w-full" />}
        error={t("ts.error")}
        onRetry={() => {
          statusRes.reload();
          credRes.reload();
        }}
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
        <div data-layout="fluid" style={enter(1)} className="enter-rise grid gap-gutter xl:grid-cols-12">
          <div className="xl:col-span-7">
            <Panel aria-labelledby="sv-tsn-enroll-plan">
              <PanelHeader id="sv-tsn-enroll-plan" title={t("tsn.enroll.planTitle")} icon={LogIn} />
              <div className="flex flex-col gap-4 p-4">
                <p className="measure text-sm text-ink-2">{t("tsn.enroll.planBody", { tag: "tag:setupvibe" })}</p>

                <Facts
                  rows={[
                    [t("tsn.cred.tailnet"), <span className="font-mono text-sm">{credTailnet || t("tsn.unknownTailnet")}</span>],
                    [t("tsn.key.tag"), <span className="font-mono text-sm">tag:setupvibe</span>],
                    [t("ts.c.state"), status?.state ?? "—"],
                  ]}
                />

                {credential?.expired && credential.expiresAt ? (
                  <Alert variant="warning" role="alert">
                    <AlertDescription className="flex items-start gap-2">
                      <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                      <span>{t("tsn.cred.expired", { date: credential.expiresAt })}</span>
                    </AlertDescription>
                  </Alert>
                ) : null}

                {sameTailnet && hasTag ? (
                  <Alert role="status">
                    <AlertDescription className="flex items-start gap-2">
                      <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-ok" />
                      <span>{t("tsn.enroll.alreadyBody", { tailnet: credTailnet })}</span>
                    </AlertDescription>
                  </Alert>
                ) : null}

                {sameTailnet && !hasTag ? (
                  <SwitchRow
                    label={t("tsn.enroll.tagSwitch")}
                    help={t("tsn.enroll.tagSwitchHelp")}
                    checked={addTag}
                    onCheckedChange={(checked) => {
                      setAddTag(checked);
                      if (!checked) setConfirmDisconnect(false);
                    }}
                  />
                ) : null}

                {needsDisconnectConfirm ? (
                  <>
                    <Alert variant="warning" role="status">
                      <AlertDescription className="flex items-start gap-2">
                        <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                        <span>{t("tsn.enroll.disconnectWarn")}</span>
                      </AlertDescription>
                    </Alert>
                    <SwitchRow
                      label={t("tsn.enroll.disconnectSwitch")}
                      help={t("tsn.enroll.disconnectSwitchHelp")}
                      checked={confirmDisconnect}
                      onCheckedChange={setConfirmDisconnect}
                    />
                  </>
                ) : null}

                {scheduled ? (
                  <Alert role="status">
                    <AlertDescription>{t("tsn.enroll.scheduled")}</AlertDescription>
                  </Alert>
                ) : null}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button variant="primary" disabled={!canEnroll} onClick={startEnroll}>
                    <LogIn size={16} aria-hidden="true" />
                    {t("tsn.enroll.button")}
                  </Button>
                </div>
              </div>
            </Panel>
          </div>

          <div className="grid gap-gutter xl:col-span-5">
            <Panel aria-labelledby="sv-tsn-enroll-compare">
              <PanelHeader id="sv-tsn-enroll-compare" title={t("tsn.enroll.compareTitle")} icon={Laptop} />
              <div className="flex flex-col gap-3 p-4 text-sm text-ink-2">
                <p>{t("tsn.enroll.compareQr")}</p>
                <p>{t("tsn.enroll.compareCred")}</p>
              </div>
            </Panel>

            {record?.available ? (
              <Panel aria-labelledby="sv-tsn-enroll-record">
                <PanelHeader id="sv-tsn-enroll-record" title={t("tsn.enroll.recordTitle")} icon={RefreshCw}>
                  <Button variant="ghost" size="md" onClick={recordRes.reload}>
                    <RefreshCw size={14} aria-hidden="true" />
                    {t("tsn.enroll.recordRefresh")}
                  </Button>
                </PanelHeader>
                <div className="flex flex-col gap-3 p-4">
                  <div>
                    <StatusBadge tone={record.ok ? "ok" : "error"}>
                      {record.ok ? t("tsn.enroll.recordOk") : t("tsn.enroll.recordFail")}
                    </StatusBadge>
                  </div>
                  {record.message ? <p className="text-sm text-ink-2">{record.message}</p> : null}
                  <Facts
                    rows={[
                      [t("tsn.enroll.recordKeyId"), record.keyId ? <span className="font-mono text-xs">{record.keyId}</span> : undefined],
                      [t("tsn.enroll.recordState"), record.state ?? undefined],
                      [t("tsn.enroll.recordKeyDeleted"), record.keyDeleted === null || record.keyDeleted === undefined ? undefined : record.keyDeleted ? t("tsn.enroll.yes") : t("tsn.enroll.no")],
                      [t("tsn.enroll.recordAt"), record.at ? dateTime(record.at, language) : undefined],
                    ]}
                  />
                </div>
              </Panel>
            ) : null}
          </div>
        </div>
      </RegionState>

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed, view) => {
            setAsk(undefined);
            if (changed && view?.status === "succeeded") {
              setScheduled(true);
              recordRes.reload();
              statusRes.reload();
            }
          }}
        />
      ) : null}
    </>
  );
}
