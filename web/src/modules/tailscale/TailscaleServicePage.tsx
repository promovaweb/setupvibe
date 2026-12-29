/**
 * Dedicated detail page of one Tailscale Serve service (`/tailscale/services/:service`, spec 0111).
 *
 * Replaces the old side DetailPanel (`?service=`): displays every service fact
 * in two columns on mobile and exposes the Remove action through `OperationDialog`.
 */
import { useState } from "react";
import { ArrowLeft, Globe, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { addWebMessages } from "../../i18n/web-messages.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import type { TailscaleService } from "../../lib/types.ts";
import { removeOptions, serviceId } from "./ServicesView.tsx";

addWebMessages({
  "pt-BR": {
    "tsw.svc.back": "Voltar",
    "tsw.svc.details": "Detalhes do serviço",
    "tsw.svc.notFound": "Serviço não encontrado",
    "tsw.svc.notFoundWhy": "Não existe serviço publicado com o identificador {id}.",
  },
  en: {
    "tsw.svc.back": "Back",
    "tsw.svc.details": "Service details",
    "tsw.svc.notFound": "Service not found",
    "tsw.svc.notFoundWhy": "No published service with identifier {id} exists.",
  },
});

function ServiceSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
      <Skeleton className="h-5 w-40" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

export function TailscaleServicePage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const { service: rawService } = useParams<{ service: string }>();
  const id = decodeSegment(rawService);
  const data = useResource(api.tailscale, []);
  const [ask, setAsk] = useState<OperationAsk>();
  const status = data.data;
  const service = (status?.services ?? []).find((entry) => serviceId(entry) === id);
  const exposure = (entry: TailscaleService) => (entry.funnel ? t("tsw.svc.public") : t("tsw.svc.private"));

  const remove = (entry: TailscaleService) =>
    setAsk({
      title: t("tsw.svc.removeTitle", { url: entry.url }),
      destructive: true,
      ...(entry.funnel ? { warning: t("tsw.fn.offWarning", { url: entry.url }) } : {}),
      request: { command: ["tailscale", "serve", "remove"], args: [], options: removeOptions(entry) },
      done: t("tsw.svc.removed"),
    });

  return (
    <>
      <PageHeader
        title={service?.url ?? id}
        meta={
          service ? (
            <div className="flex flex-wrap items-center gap-2">
              <code className="font-mono text-sm text-ink-2">{serviceId(service)}</code>
              <StatusBadge tone={service.funnel ? "warn" : "off"}>{exposure(service)}</StatusBadge>
            </div>
          ) : undefined
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/tailscale/services">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("tsw.svc.back")}
              </Link>
            </Button>
            {service && !service.service ? (
              <Button variant="danger" onClick={() => remove(service)}>
                <Trash2 size={16} aria-hidden="true" />
                {t("tsw.svc.remove")}
              </Button>
            ) : null}
            <Button onClick={data.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </>
        }
      />

      <RegionState loading={data.loading} failed={data.failed} ready={!!status} skeleton={<ServiceSkeleton />} error={t("ts.error")} onRetry={data.reload}>
        {service ? (
          <Panel aria-labelledby="sv-ts-service" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-ts-service" title={t("tsw.svc.details")} icon={Globe} />
            <div className="p-4">
              <Facts
                columns
                rows={[
                  [t("ts.svc.target"), <span className="font-mono text-sm break-all">{service.target}</span>],
                  [t("ts.svc.protocol"), service.scheme.toUpperCase()],
                  [t("ts.svc.port"), <span className="num">{String(service.port)}</span>],
                  [t("ts.svc.path"), service.scheme === "tcp" ? undefined : service.path],
                  [t("ts.svc.service"), service.service],
                  ["Funnel", exposure(service)],
                ]}
              />
            </div>
          </Panel>
        ) : (
          <EmptyNote
            className="max-w-none"
            icon={Globe}
            title={t("tsw.svc.notFound")}
            body={t("tsw.svc.notFoundWhy", { id })}
            action={
              <Button variant="primary" asChild>
                <Link href="/tailscale/services">
                  <ArrowLeft size={16} aria-hidden="true" />
                  {t("tsw.svc.back")}
                </Link>
              </Button>
            }
          />
        )}
      </RegionState>

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) navigate("/tailscale/services");
          }}
        />
      ) : null}
    </>
  );
}
