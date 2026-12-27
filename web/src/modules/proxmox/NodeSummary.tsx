/**
 * Summary of a node (spec 0106, T029): what asks for attention, each notice
 * with the way to the tab that solves it, the use of the machine, its system
 * and its repositories. The state comes from the page; the services, updates
 * and certificates are read here, and one that fails leaves the others.
 */
import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxNodeDetail, ProxmoxNodeUsage } from "../../lib/types.ts";
import { uptime } from "../machine/MachinePage.tsx";
import { Meta } from "./Meta.tsx";
import { share } from "./model.ts";
import type { NodePart } from "./NodeRegion.tsx";
import { certificateText, planNotes, subscriptionText, type NodeTab } from "./node.ts";

interface Notice {
  key: string;
  tone: "warn" | "error";
  text: string;
  tab: "services" | "updates" | "certificates";
}

interface NodeSummaryProps extends NodePart {
  detail: ProxmoxNodeDetail;
  /** Changes when the page is read again. */
  turn: number;
  tabHref(tab: NodeTab): string;
}

export function NodeSummary({ connection, node, load, detail, turn, tabHref }: NodeSummaryProps) {
  const { t, language } = useI18n();
  const checks = useResource(async () => {
    const quiet = <T,>(read: Promise<T>) => read.catch(() => null);
    const [services, updates, certificates] = await Promise.all([quiet(load(connection, node, "services")), quiet(load(connection, node, "updates")), quiet(load(connection, node, "certificates"))]);
    return { services: services?.services, updates: updates?.updates, certificates: certificates?.certificates };
  }, [connection, node, turn]);
  const { services, updates, certificates } = checks.data ?? {};
  const notices: Notice[] = [
    ...(detail.rebootPending ? [{ key: "reboot", tone: "warn" as const, text: t("pve.nd.n.reboot", { version: detail.newestKernel ?? "" }), tab: "updates" as const }] : []),
    ...(services ?? []).filter((service) => service.state === "failed").map((service) => ({ key: `service-${service.name}`, tone: "error" as const, text: t("pve.nd.n.service", { name: service.name }), tab: "services" as const })),
    ...(updates?.length ? [{ key: "updates", tone: "warn" as const, text: updates.length === 1 ? t("pve.nd.n.update") : t("pve.nd.n.updates", { n: updates.length }), tab: "updates" as const }] : []),
    ...(certificates ?? [])
      .filter(({ state }) => state === "expiring" || state === "expired")
      .map((entry) => ({ key: `certificate-${entry.file}`, tone: entry.state === "expired" ? ("error" as const) : ("warn" as const), text: t("pve.nd.n.expiring", { name: entry.file, when: certificateText(entry, t) }), tab: "certificates" as const })),
    ...(detail.warning ? [{ key: "enterprise", tone: "warn" as const, text: t("pve.nd.n.enterprise"), tab: "updates" as const }] : []),
  ];
  const unread = checks.data ? (["services", "updates", "certificates"] as const).filter((name) => checks.data![name] === undefined) : [];
  const of = ({ usedBytes, totalBytes }: ProxmoxNodeUsage) => t("pve.of", { used: bytes(usedBytes ?? 0, language), total: bytes(totalBytes ?? 0, language) });
  const meters = [
    ["memory", t("vm.f.memory"), detail.memory],
    ["swap", t("pve.nd.swap"), detail.swap],
    ["disk", t("pve.nd.root"), detail.rootDisk],
  ] as const;
  const { cpu, bootMode, secureBoot, repositories } = detail;
  const mono = (text: string | null) => (text === null ? undefined : <span className="font-mono">{text}</span>);

  return (
    <div className="grid items-start gap-gutter xl:grid-cols-12">
      <Panel aria-labelledby="sv-nd-notices" className="h-auto xl:order-2 xl:col-span-5">
        <PanelHeader id="sv-nd-notices" title={t("pve.nd.notices")} icon={conceptIcon("warning")} />
        <div className="p-4">
          {notices.length ? (
            <ul aria-label={t("pve.nd.noticesOf", { name: node })} className="flex flex-col">
              {notices.map(({ key, tone, text, tab }) => {
                const Icon = tone === "error" ? CircleAlert : TriangleAlert;
                return (
                  <li key={key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-rule py-3 text-sm first:pt-0 last:border-b-0 last:pb-0">
                    <span className="flex min-w-0 flex-1 basis-56 items-start gap-2">
                      <Icon size={16} aria-hidden="true" className={tone === "error" ? "mt-0.5 shrink-0 text-error" : "mt-0.5 shrink-0 text-warn"} />
                      <span className="min-w-0 break-words">{text}</span>
                    </span>
                    <Link href={tabHref(tab)} className="font-medium whitespace-nowrap pointer-coarse:min-h-11 pointer-coarse:content-center">
                      {t(`pve.nd.see.${tab}`)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : checks.data && !unread.length ? (
            <EmptyNote framed={false} icon={CircleCheck} title={t("pve.nd.calm")} body={t("pve.nd.calmBody")} />
          ) : null}
          {checks.data ? null : (
            <div role="status" aria-label={t("pve.nd.checking")} aria-busy="true" className={notices.length ? "mt-3 border-t border-rule pt-3" : undefined}>
              <Skeleton className="h-5 w-full" />
            </div>
          )}
          {unread.length ? <p className={notices.length ? "mt-3 border-t border-rule pt-3 text-sm text-ink-2" : "text-sm text-ink-2"}>{t("pve.nd.notChecked", { names: unread.map((name) => t(`pve.nd.tab.${name}`)).join(", ") })}</p> : null}
        </div>
      </Panel>
      <div className="flex min-w-0 flex-col gap-gutter xl:order-1 xl:col-span-7">
        <Panel aria-labelledby="sv-nd-usage" className="h-auto">
          <PanelHeader id="sv-nd-usage" title={t("pve.nd.usage")} icon={conceptIcon("load")} />
          <div className="flex flex-col gap-4 p-4">
            {cpu.used === null ? null : <MeterRow icon={conceptIcon("cpu")} label="CPU" percent={cpu.used * 100} />}
            {meters.map(([icon, label, use]) => {
              const used = share(use.usedBytes, use.totalBytes);
              return used === undefined ? null : <MeterRow key={icon} icon={conceptIcon(icon)} label={label} value={of(use)} percent={used} />;
            })}
          </div>
        </Panel>
        <Panel aria-labelledby="sv-nd-system" className="h-auto">
          <PanelHeader id="sv-nd-system" title={t("pve.nd.system")} icon={conceptIcon("details")} />
          <div className="p-4">
            <Facts
              columns
              rows={[
                [t("pve.nd.version"), detail.version === null ? undefined : <span className="num">{detail.version}</span>],
                [t("pve.nd.kernel"), mono(detail.kernel)],
                ...(detail.rebootPending ? [[t("pve.nd.newest"), mono(detail.newestKernel)] as const] : []),
                [t("pve.nd.uptime"), detail.uptimeSeconds === null ? undefined : <span className="num">{uptime(detail.uptimeSeconds)}</span>],
                [t("pve.nd.load"), detail.load.length ? <span className="num">{detail.load.map((value) => value.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })).join("  ")}</span> : undefined],
                [t("pve.nd.cpu"), cpu.model],
                [t("pve.nd.threads"), cpu.cores === null || cpu.threads === null ? undefined : t("pve.nd.threadsOf", { cores: cpu.cores, threads: cpu.threads })],
                [t("pve.nd.bootMode"), bootMode === null ? undefined : t(bootMode === "efi" && secureBoot ? "pve.nd.boot.efiSecure" : `pve.nd.boot.${bootMode}`)],
                [t("pve.nd.subscription"), subscriptionText(detail.subscription, t)],
              ]}
            />
            {detail.notes.map((note) => (
              <p key={note} className="mt-3 flex items-start gap-2 text-sm text-warn">
                <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                {note}
              </p>
            ))}
          </div>
        </Panel>
        <Panel aria-labelledby="sv-nd-repositories" className="h-auto">
          <PanelHeader id="sv-nd-repositories" title={t("pve.nd.repositories")} icon={conceptIcon("inventory")} />
          <div className="p-4 text-sm">
            {repositories?.length ? (
              <ul aria-label={t("pve.nd.repositoriesOf", { name: node })} className="flex flex-col">
                {repositories.map((repository, index) => (
                  <li key={`${repository.file}-${index}`} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5 border-b border-rule py-3 first:pt-0 last:border-b-0 last:pb-0">
                    <span className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
                      <span className="font-mono break-all">{repository.uris.join(", ")}</span>
                      <Meta className="text-ink-2" items={[repository.suites.join(", "), repository.components.join(", ")]} />
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                      {repository.enterprise ? <StatusBadge tone={detail.warning && repository.enabled ? "warn" : "off"}>{t("pve.nd.needsSubscription")}</StatusBadge> : null}
                      <StatusBadge tone={repository.enabled ? "ok" : "off"}>{t(repository.enabled ? "pve.nd.on" : "pve.nd.off")}</StatusBadge>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-2">{t(repositories ? "pve.nd.repositoriesNone" : "pve.nd.repositoriesUnread")}</p>
            )}
            {detail.warning ? planNotes(detail.warning, t).map((note) => <p key={note} className="measure mt-3 border-t border-rule pt-3 text-ink-2">{note}</p>) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
