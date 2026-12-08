/**
 * Panel view of the Tailscale module (spec 0054): the SetupVibe published by
 * the name of this machine in the tailnet with Tailscale Serve, only inside
 * the tailnet and never through Funnel. It reads `GET /api/v1/tailscale/panel`
 * and shows the state in a Switch, the address with Copy and Open, the local
 * target and port, and each impediment with its explanation and next step.
 *
 * The Switch never changes on its own: a click asks the operation dialog to
 * run `tailscale panel on` or `off` (plan, confirmation, progress, result),
 * and the state is read again afterwards. An address that already serves
 * another target opens an alert dialog that names it and carries
 * `--replace`; any other impediment disables the Switch. A target that no
 * longer follows the service port is shown with the button that fixes it,
 * which is `tailscale panel on` again (DEC-004: no write happens by itself).
 */
import { Copy, ExternalLink, Globe, RefreshCw, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import type { OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";

export function PanelView({ onAsk, turn }: { onAsk(ask: OperationAsk): void; /** Changes after an operation, to read the Panel again. */ turn: number }) {
  const { t } = useI18n();
  const panel = useResource(api.tailscalePanel, [turn]);
  const data = panel.data;
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!data) {
    return <RegionState loading={panel.loading} failed={panel.failed} ready={false} skeleton={<Skeleton className="h-64 w-full" />} error={t("tsw.pn.error")} onRetry={panel.reload}>{null}</RegionState>;
  }

  const blocking = data.impediments.filter((i) => i.code !== "conflict");
  const turnOn = (replace: boolean) =>
    onAsk({
      title: replace ? t("tsw.pn.replaceTitle") : t("tsw.pn.onTitle"),
      ...(replace ? { alert: true, warning: t("tsw.pn.replaceWarning", { target: data.conflict?.target ?? "" }) } : { warning: t("tsw.pn.onWarning", { url: data.url ?? "" }) }),
      request: { command: ["tailscale", "panel", "on"], args: [], options: replace ? { replace: true } : {} },
      done: t("tsw.pn.published"),
    });
  const turnOff = () =>
    onAsk({
      title: t("tsw.pn.offTitle"),
      warning: t("tsw.pn.offWarning", { url: data.url ?? "" }),
      request: { command: ["tailscale", "panel", "off"], args: [], options: {} },
      done: t("tsw.pn.removed"),
    });
  const copy = async () => {
    if (!data.url) return;
    try {
      await navigator.clipboard.writeText(data.url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <SummaryStrip
        label={t("strip.label", { name: t("view.tailscale.panel") })}
        style={enter(1)}
        className="enter-rise"
        figures={[
          { label: t("tsw.pn.state"), value: data.enabled ? t("tsw.pn.on") : t("tsw.pn.off"), tone: data.enabled ? (data.aligned ? "ok" : "warn") : undefined },
          { label: t("tsw.pn.port"), value: data.port },
          { label: t("tsw.pn.blocked"), value: data.impediments.length, tone: data.impediments.length ? "warn" : undefined },
        ]}
      />
      <div style={enter(2)} className="enter-rise grid gap-gutter lg:grid-cols-12">
        <Panel aria-labelledby="sv-ts-panel" className="lg:col-span-7">
          <PanelHeader id="sv-ts-panel" title={t("tsw.pn.title")} icon={Globe} />
          <div className="flex flex-col gap-4 p-4">
            <SwitchRow
              label={t("tsw.pn.switch")}
              help={t("tsw.pn.switchHelp")}
              stateText={data.enabled ? t("tsw.pn.on") : t("tsw.pn.off")}
              checked={data.enabled}
              disabled={blocking.length > 0 && !data.enabled}
              onCheckedChange={() => (data.enabled && data.aligned ? turnOff() : turnOn(Boolean(data.conflict)))}
            />
            <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
              <dt className="text-ink-2">{t("tsw.pn.address")}</dt>
              <dd className="min-w-0 font-mono break-all text-ink">{data.url ?? "-"}</dd>
              <dt className="text-ink-2">{t("tsw.pn.target")}</dt>
              <dd className="min-w-0 font-mono break-all text-ink">{data.target}</dd>
              <dt className="text-ink-2">{t("tsw.pn.port")}</dt>
              <dd className="font-mono text-ink">{data.port}</dd>
            </dl>
            {data.url ? (
              <div className="flex flex-wrap gap-2">
                <Button data-copied={copied ? "true" : undefined} onClick={() => void copy()} className="min-w-26">
                  <Copy size={16} aria-hidden="true" />
                  {t(copied ? "op.copiedShort" : "op.copy")}
                </Button>
                <a href={data.url} target="_blank" rel="noreferrer" className={buttonVariants({ className: "text-accent" })}>
                  <ExternalLink size={16} aria-hidden="true" />
                  {t("tsw.pn.open")}
                </a>
                <span aria-live="polite" className="sr-only">
                  {copied ? t("op.copied") : ""}
                </span>
              </div>
            ) : null}
            {data.misaligned ? (
              <div role="note" className="flex flex-col gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-warn sm:flex-row sm:items-center">
                <span className="flex min-w-0 flex-1 items-start gap-2">
                  <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span className="min-w-0">{t("tsw.pn.misaligned", { current: data.misaligned.current, wanted: data.misaligned.wanted })}</span>
                </span>
                <Button onClick={() => turnOn(false)}>
                  <RefreshCw size={16} aria-hidden="true" />
                  {t("tsw.pn.fix")}
                </Button>
              </div>
            ) : null}
          </div>
        </Panel>
        <Panel aria-labelledby="sv-ts-panel-why" className="lg:col-span-5">
          <PanelHeader id="sv-ts-panel-why" title={t("tsw.pn.blocked")} icon={TriangleAlert} />
          <div className="flex flex-col gap-3 p-4">
            {data.impediments.length ? (
              <ul className="flex flex-col gap-3">
                {data.impediments.map((i) => (
                  <li key={i.code} className="flex flex-col gap-1 rounded-md border border-warn-line bg-warn-soft px-3 py-2">
                    <span className="flex items-start gap-2 text-warn">
                      <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                      <span className="min-w-0">{i.message}</span>
                    </span>
                    <span className="pl-6 text-sm text-ink-2">{i.next}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 text-sm text-ink-2">
                <StatusBadge tone="ok">{t("tsw.pn.ready")}</StatusBadge>
                {t("tsw.pn.readyBody")}
              </p>
            )}
            <p className="text-sm text-ink-2">{t("tsw.pn.about")}</p>
          </div>
        </Panel>
      </div>
    </>
  );
}
