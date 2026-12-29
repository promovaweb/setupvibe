/**
 * Single machine Tailscale install and address-switch page
 * (`/machines/:name/tailscale`, spec 0118, T059, AC-037).
 */
import { useState } from "react";
import { ArrowLeft, Globe, Network, Play, Server, ShieldAlert, TriangleAlert } from "lucide-react";
import { Link, useParams } from "wouter";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { useMachineDetail } from "./model.ts";
import "./messages.ts";

export function MachineTailscalePage() {
  const { t } = useI18n();
  const { name: rawName } = useParams<{ name: string }>();
  const name = decodeSegment(rawName);
  const data = useMachineDetail(name);
  const [ask, setAsk] = useState<OperationAsk>();

  const machine = data.machine;
  const errKind = data.errorKind;

  const startInstall = () => {
    if (!machine) return;
    setAsk({
      title: t("mach.ts.singleTitle", { name: machine.name }),
      request: { command: ["machines", "tailscale", "install"], args: [machine.name], options: { yes: true } },
      done: t("mach.ts.installDone"),
      expected: { 10: t("mach.ts.installDone") },
    });
  };

  const startUseAddress = (dns: boolean) => {
    if (!machine) return;
    setAsk({
      title: dns ? t("mach.useDns") : t("mach.useAddress"),
      request: {
        command: ["machines", "tailscale", "use-address"],
        args: [machine.name],
        options: dns ? { dns: true, yes: true } : { yes: true },
      },
      done: t("mach.ts.useAddressDone"),
    });
  };

  return (
    <>
      <PageHeader
        title={t("mach.ts.singleTitle", { name })}
        description={t("mach.ts.singleSub")}
        icon={Network}
        actions={
          <Button variant="outline" asChild>
            <Link href={`/machines/${encodeURIComponent(name)}`}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("mach.back")}
            </Link>
          </Button>
        }
      />

      {data.loading ? (
        <Skeleton className="h-44 max-w-xl" />
      ) : errKind === "forbidden" ? (
        <EmptyNote className="max-w-none" icon={ShieldAlert} title={t("mach.forbiddenTitle")} body={t("mach.forbiddenBody")} />
      ) : errKind === "unavailable" ? (
        <EmptyNote className="max-w-none" icon={TriangleAlert} title={t("mach.unavailableTitle")} body={t("mach.unavailableBody")} />
      ) : !machine ? (
        <EmptyNote className="max-w-none" icon={Server} title={t("mach.notFoundTitle")} body={t("mach.notFoundBody", { name })} />
      ) : (
        <div style={enter(1)} className="enter-rise grid max-w-xl gap-gutter">
          <Panel aria-labelledby="sv-mach-ts-install">
            <PanelHeader id="sv-mach-ts-install" title={t("mach.tailscale")} icon={Network} />
            <div className="flex flex-col gap-4 p-4">
              <p className="text-sm text-ink-2">{t("mach.ts.sub")}</p>
              <div>
                <Button type="button" variant="primary" onClick={startInstall}>
                  <Play size={16} aria-hidden="true" />
                  {t("mach.tailscale")}
                </Button>
              </div>
            </div>
          </Panel>

          <Panel aria-labelledby="sv-mach-ts-addr">
            <PanelHeader id="sv-mach-ts-addr" title={t("mach.ts.useAddressTitle")} icon={Globe} />
            <div className="flex flex-col gap-4 p-4">
              <p className="text-sm text-ink-2">{t("mach.ts.useAddressDesc")}</p>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" onClick={() => startUseAddress(false)}>
                  <Network size={16} aria-hidden="true" />
                  {t("mach.useAddress")}
                </Button>
                <Button type="button" variant="outline" onClick={() => startUseAddress(true)}>
                  <Globe size={16} aria-hidden="true" />
                  {t("mach.useDns")}
                </Button>
              </div>
            </div>
          </Panel>
        </div>
      )}

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) data.reload();
          }}
        />
      ) : null}
    </>
  );
}
