/**
 * Funnel view of the Tailscale module (spec 0049, US-002): whether the
 * tailnet allows Funnel, the ports it accepts and each HTTPS address of
 * this machine with its exposure. Opening an address to the internet is an
 * alert dialog that names the URL and the port; closing it is a plain
 * operation. Without Funnel in the tailnet the view says so and gives the
 * next step, and no address offers to open.
 */
import { Globe, Lock, ShieldAlert, TriangleAlert } from "lucide-react";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import type { OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { TailscaleData } from "../../lib/types.ts";

export function FunnelView({ status, onAsk }: { status: TailscaleData; onAsk(ask: OperationAsk): void }) {
  const { t } = useI18n();
  const funnel = status.funnel ?? { available: false, ports: [443, 8443, 10000], listeners: [] };
  const listeners = funnel.listeners;
  const openUp = (url: string, port: number) =>
    onAsk({
      title: t("tsw.fn.openTitle", { url }),
      alert: true,
      warning: t("tsw.fn.onWarning", { url, port }),
      request: { command: ["tailscale", "funnel", "on"], args: [], options: { listen: String(port), "confirm-public": true } },
      done: t("tsw.fn.opened"),
    });
  const close = (url: string, port: number) =>
    onAsk({
      title: t("tsw.fn.closeTitle", { url }),
      warning: t("tsw.fn.offWarning", { url }),
      request: { command: ["tailscale", "funnel", "off"], args: [], options: { listen: String(port) } },
      done: t("tsw.fn.closed"),
    });
  return (
    <>
      <SummaryStrip
        label={t("strip.label", { name: "Funnel" })}
        style={enter(1)}
        className="enter-rise"
        figures={[
          { label: t("tsw.fn.inTailnet"), value: funnel.available ? t("tsw.fn.on") : t("tsw.fn.off"), tone: funnel.available ? "ok" : "warn" },
          { label: t("tsw.fn.addresses"), value: listeners.length },
          { label: t("tsw.svc.onInternet"), value: listeners.filter((l) => l.enabled).length, tone: listeners.some((l) => l.enabled) ? "warn" : undefined },
          { label: t("ts.fn.ports"), value: funnel.ports.join(", ") },
        ]}
      />
      {!funnel.available ? (
        <p role="note" style={enter(2)} className="enter-rise flex items-start gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-warn">
          <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span className="min-w-0">{t("tsw.fn.unavailable")}</span>
        </p>
      ) : null}
      {listeners.length ? (
        <div style={enter(2)} className="enter-rise grid gap-gutter lg:grid-cols-2">
          {listeners.map((l, index) => (
            <Panel key={l.url} aria-labelledby={`sv-ts-fn-${index}`}>
              <PanelHeader id={`sv-ts-fn-${index}`} title={l.url} icon={l.enabled ? ShieldAlert : Lock} />
              <div className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone={l.enabled ? "warn" : "off"}>{l.enabled ? t("tsw.svc.public") : t("tsw.svc.private")}</StatusBadge>
                  <span className="text-sm text-ink-2">{t("tsw.fn.portPaths", { port: l.port, paths: l.paths.join(", ") })}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {l.enabled ? (
                    <Button onClick={() => close(l.url, l.port)}>
                      <Lock size={16} aria-hidden="true" />
                      {t("tsw.fn.close")}
                    </Button>
                  ) : funnel.available ? (
                    <Button variant="danger" onClick={() => openUp(l.url, l.port)}>
                      <Globe size={16} aria-hidden="true" />
                      {t("tsw.fn.open")}
                    </Button>
                  ) : null}
                </div>
              </div>
            </Panel>
          ))}
        </div>
      ) : (
        <EmptyNote icon={Globe} title={t("tsw.fn.empty")} body={t("tsw.fn.emptyBody")} />
      )}
    </>
  );
}
