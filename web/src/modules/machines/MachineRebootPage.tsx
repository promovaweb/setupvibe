/**
 * Single-machine safe reboot page (`/machines/:name/reboot`, spec 0119, T044, AC-027).
 *
 * Preserves 403/503 vs 404 distinction before rendering the typed-name reboot
 * confirmation for the selected machine.
 */
import { ArrowLeft, Power, RefreshCw, Server, ShieldAlert, TriangleAlert } from "lucide-react";
import { Link, useParams } from "wouter";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { MachinesRebootPage } from "./MachinesRebootPage.tsx";
import { useMachineDetail } from "./model.ts";
import "./messages.ts";

export function MachineRebootPage() {
  const { t } = useI18n();
  const { name: rawName } = useParams<{ name: string }>();
  const name = decodeSegment(rawName);
  const data = useMachineDetail(name);

  if (data.loading) {
    return (
      <>
        <PageHeader title={t("mach.reb.singleTitle", { name })} description={t("mach.reb.singleSub")} icon={Power} />
        <Skeleton className="h-56 max-w-xl" />
      </>
    );
  }

  if (data.errorKind === "forbidden") {
    return (
      <>
        <PageHeader title={t("mach.reb.singleTitle", { name })} description={t("mach.reb.singleSub")} icon={Power} />
        <EmptyNote className="max-w-none" icon={ShieldAlert} title={t("mach.forbiddenTitle")} body={t("mach.forbiddenBody")} />
      </>
    );
  }

  if (data.errorKind === "unavailable") {
    return (
      <>
        <PageHeader title={t("mach.reb.singleTitle", { name })} description={t("mach.reb.singleSub")} icon={Power} />
        <EmptyNote
          className="max-w-none"
          icon={TriangleAlert}
          title={t("mach.unavailableTitle")}
          body={t("mach.unavailableBody")}
          action={
            <Button type="button" variant="outline" onClick={data.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("app.retry")}
            </Button>
          }
        />
      </>
    );
  }

  if (data.errorKind === "not-found" || !data.machine) {
    return (
      <>
        <PageHeader title={t("mach.reb.singleTitle", { name })} description={t("mach.reb.singleSub")} icon={Power} />
        <EmptyNote
          className="max-w-none"
          icon={Server}
          title={t("mach.notFoundTitle")}
          body={t("mach.notFoundBody", { name })}
          action={
            <Button variant="primary" asChild>
              <Link href="/machines">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("mach.backList")}
              </Link>
            </Button>
          }
        />
      </>
    );
  }

  return <MachinesRebootPage fixedMachine={data.machine.name} />;
}
