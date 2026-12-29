/**
 * Machine terminal CLI card page (`/machines/:name/terminal`, spec 0119, T044, AC-003).
 *
 * The browser never opens an interactive terminal or accepts free commands:
 * displays the CLI command returned by the API (`terminal`) with Copy and a
 * one-sentence explanation.
 */
import { ArrowLeft, RefreshCw, Server, ShieldAlert, Terminal, TriangleAlert } from "lucide-react";
import { Link, useParams } from "wouter";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { CliCommandCard } from "../../components/tailscale/CliCommandCard.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { useMachineDetail } from "./model.ts";
import "./messages.ts";

export function MachineTerminalPage() {
  const { t } = useI18n();
  const { name: rawName } = useParams<{ name: string }>();
  const name = decodeSegment(rawName);
  const data = useMachineDetail(name);

  return (
    <>
      <PageHeader
        title={t("mach.term.title", { name })}
        description={t("mach.term.sub")}
        icon={Terminal}
        actions={
          <Button variant="outline" asChild>
            <Link href={`/machines/${encodeURIComponent(name)}`}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("mach.act.backMachine")}
            </Link>
          </Button>
        }
      />

      {data.loading ? (
        <Skeleton className="h-44 max-w-xl" />
      ) : data.errorKind === "forbidden" ? (
        <EmptyNote
          className="max-w-none"
          icon={ShieldAlert}
          title={t("mach.forbiddenTitle")}
          body={t("mach.forbiddenBody")}
        />
      ) : data.errorKind === "unavailable" ? (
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
      ) : data.errorKind === "not-found" || !data.machine ? (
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
      ) : (
        <div style={enter(1)} className="enter-rise max-w-xl">
          <CliCommandCard
            title={t("mach.term.cardTitle")}
            description={t("mach.term.why")}
            command={data.terminal ?? `setupvibe machines ssh ${data.machine.name}`}
          />
        </div>
      )}
    </>
  );
}
