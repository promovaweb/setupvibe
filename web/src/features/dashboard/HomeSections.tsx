/**
 * Sectioned Home (Painel) composition (spec 0057, DEC-005).
 *
 * Groups the real modules of the running edition into thematic sections on a
 * fluid grid of at most 3 columns (`grid-cols-1 gap-gutter lg:grid-cols-2
 * 2xl:grid-cols-3`). Only `LiveGauges` and `NextStepBanner` span full width; every operational card uses 1 or 2
 * columns chosen by content and closed per section row via `balanceRow`.
 * Secondary resources are fetched only when the active edition includes their
 * module (and `/docker/containers` is skipped when Docker access is disabled).
 */
import { useId } from "react";
import type { NavItem } from "../../app/modules.ts";
import { enter } from "../../components/shell/PageHeader.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type {
  DisksData,
  DockerContainer,
  DoctorData,
  InventoryData,
  LogsData,
  MachineData,
  ModuleCard,
  Overview,
  ProxmoxData,
  QemuData,
  SettingsView,
  SystemInfo,
  TailscaleData,
  UsersData,
} from "../../lib/types.ts";
import { passes } from "../../modules/inventory/model.ts";
import { LiveGauges } from "./LiveGauges.tsx";
import { NextStepBanner } from "./NextStepBanner.tsx";
import {
  AboutSystemCard,
  DiskMountsCard,
  DockerStateCard,
  DoctorFindingsCard,
  InventorySummaryCard,
  MachineSummaryCard,
  PendingUpdatesCard,
  ProxmoxCard,
  RecentRunsCard,
  ServiceSecurityCard,
  TailscalePeersCard,
  UsersAccessCard,
  VirtualCard,
} from "./SectionCards.tsx";
import { CARD_SPAN, balanceRow, visibleSections } from "./homeSections.ts";
import { useResource, type Resource } from "./useResource.ts";

/** Returns a settled no-op resource when a module is not active in the edition. */
function useOptionalResource<T>(enabled: boolean, load: () => Promise<T>, deps: readonly unknown[]): Resource<T> {
  return useResource<T>(
    () => (enabled ? load() : new Promise<T>(() => undefined)),
    [enabled, ...deps],
  );
}

interface HomeSectionsProps {
  overview: Resource<Overview>;
  items: readonly NavItem[];
  system?: SystemInfo;
  dockerEnabled: boolean;
}

export function HomeSections({ overview, items, system, dockerEnabled }: HomeSectionsProps) {
  const { t } = useI18n();
  const liveId = useId();
  const baseId = useId();

  const moduleIds = new Set(items.map((item) => item.id));
  const sections = visibleSections(moduleIds);
  const cardsByModule = new Map<string, ModuleCard>((overview.data?.cards ?? []).map((card) => [card.module, card]));
  const itemById = new Map<string, NavItem>(items.map((item) => [item.id, item]));
  const shortcutOf = (id: string) => itemById.get(id)?.key || undefined;

  const hasInventory = moduleIds.has("inventory");
  const hasDoctor = moduleIds.has("doctor");
  const hasLogs = moduleIds.has("logs");
  const hasDocker = moduleIds.has("docker");
  const hasQemu = moduleIds.has("qemu");
  const hasProxmox = moduleIds.has("proxmox");
  const hasTailscale = moduleIds.has("tailscale");
  const hasUsers = moduleIds.has("user");
  const hasSettings = moduleIds.has("settings") || moduleIds.has("service");
  const hasAbout = moduleIds.has("about");

  const disks = useResource<DisksData>(api.disks, []);
  const machine = useOptionalResource<MachineData>(moduleIds.has("machine"), api.machine, []);
  const inventory = useOptionalResource<InventoryData>(hasInventory, api.inventory, []);
  const doctor = useOptionalResource<DoctorData>(hasDoctor, api.doctor, []);
  const logs = useOptionalResource<LogsData>(hasLogs, () => api.logs(), []);
  const containers = useOptionalResource<DockerContainer[]>(hasDocker && dockerEnabled, api.dockerContainers, []);
  const qemu = useOptionalResource<QemuData>(hasQemu, api.qemu, []);
  const proxmox = useOptionalResource<ProxmoxData>(hasProxmox, api.proxmox, []);
  const tailscale = useOptionalResource<TailscaleData>(hasTailscale, api.tailscale, []);
  const users = useOptionalResource<UsersData>(hasUsers, api.users, []);
  const settings = useOptionalResource<SettingsView>(hasSettings, api.settings, []);

  // Natural content-driven widths (1 for compact, 2 for list/rich), closed to 3 per multi-card row.
  const diskCount = disks.data?.disks.length ?? 0;
  const [diskSize, machineSize] = balanceRow([diskCount > 1 ? 2 : 1, 1], 1);

  const pendingCount = (inventory.data?.categories ?? [])
    .flatMap((cat) => cat.items)
    .filter((item) => passes(item, "problems")).length;
  const [inventorySize, pendingSize] = balanceRow([1, pendingCount > 0 ? 2 : 1], 0);

  const doctorIssues = (doctor.data?.findings ?? []).filter((f) => f.level === "fail" || f.level === "warn").length;
  const runsCount = logs.data?.runs.length ?? 0;
  const healthSizes =
    hasDoctor && hasLogs
      ? balanceRow([doctorIssues > 0 ? 2 : 1, runsCount > 0 ? 2 : 1], 0)
      : hasDoctor
        ? balanceRow([doctorIssues > 0 ? 2 : 1])
        : balanceRow([runsCount > 0 ? 2 : 1]);
  const doctorSize = hasDoctor ? healthSizes[0]! : "1";
  const logsSize = hasLogs ? (hasDoctor ? healthSizes[1]! : healthSizes[0]!) : "1";

  const dockerNatural: 1 | 2 = dockerEnabled && (containers.data?.length ?? 0) > 0 ? 2 : 1;
  const vmCount = qemu.data?.vms.ok ? qemu.data.vms.data.items.length : 0;
  const qemuNatural: 1 | 2 = vmCount > 0 ? 2 : 1;
  const virtualSizes =
    hasDocker && hasQemu
      ? balanceRow([dockerNatural, qemuNatural], dockerEnabled ? 0 : 1)
      : hasDocker
        ? hasProxmox
          ? // Proxmox closes the row with Docker; the one with a list keeps the two columns.
            balanceRow([dockerNatural, 1], dockerNatural === 2 ? 0 : 1)
          : balanceRow([dockerNatural])
        : balanceRow([qemuNatural]);
  const dockerSize = hasDocker ? virtualSizes[0]! : "1";
  const qemuSize = hasQemu ? (hasDocker ? virtualSizes[1]! : virtualSizes[0]!) : "1";

  // Beside Docker alone it shares the row; after Docker and QEMU, or by itself, it takes a row of its own.
  const proxmoxSize = hasDocker && !hasQemu ? virtualSizes[1]! : "3";

  const tsNatural: 1 | 2 = tailscale.data && !tailscale.data.installed ? 1 : 2;
  const networkSizes =
    hasTailscale && hasUsers
      ? balanceRow([tsNatural, 1], tsNatural === 1 ? 1 : 0)
      : hasTailscale
        ? balanceRow([tsNatural])
        : balanceRow([1]);
  const tailscaleSize = hasTailscale ? networkSizes[0]! : "1";
  const usersSize = hasUsers ? (hasTailscale ? networkSizes[1]! : networkSizes[0]!) : "1";

  const serviceSizes =
    hasSettings && hasAbout ? balanceRow([1, 1], 0) : balanceRow([1]);
  const serviceSize = hasSettings ? serviceSizes[0]! : "1";
  const aboutSize = hasAbout ? (hasSettings ? serviceSizes[1]! : serviceSizes[0]!) : "1";

  const data = overview.data;
  const target = data ? items.find((item) => item.id === data.next.target) : undefined;
  let step = 1;

  return (
    <div role="region" aria-label={t("dash.modules")} aria-busy={overview.loading && !data} className="flex flex-col gap-6">
      {sections.map((section) => {
        const headingId = `${baseId}-${section.id}`;
        const SectionIcon = conceptIcon(section.icon);
        return (
          <section key={section.id} data-home-section={section.id} aria-labelledby={headingId} className="flex flex-col gap-3">
            <h2 id={headingId} className="flex items-center gap-2 font-display text-lg leading-tight font-bold text-ink">
              <span data-section-icon="" aria-hidden="true" className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-rule bg-well text-ink-2">
                <SectionIcon size={15} />
              </span>
              {t(section.titleKey)}
            </h2>
            <div data-layout="fluid" className="grid grid-cols-1 gap-gutter lg:grid-cols-2 2xl:grid-cols-3">
              {section.id === "machine" ? (
                <>
                  <LiveGauges
                    headingId={liveId}
                    style={enter(step++)}
                    className={`enter-rise overflow-hidden ${CARD_SPAN["3"]}`}
                  />
                  <div className={CARD_SPAN["3"]}>
                    {data ? (
                      <NextStepBanner next={data.next} route={target?.route ?? `/${data.next.target}`} />
                    ) : (
                      <Skeleton className="h-[4.5rem] rounded-lg" />
                    )}
                  </div>
                  <DiskMountsCard disks={disks} size={diskSize!} style={enter(step++)} />
                  <MachineSummaryCard
                    card={cardsByModule.get("machine")}
                    machine={machine.data}
                    system={system}
                    shortcut={shortcutOf("machine")}
                    size={machineSize!}
                    style={enter(step++)}
                  />
                </>
              ) : null}

              {section.id === "tools" && hasInventory ? (
                <>
                  <InventorySummaryCard
                    card={cardsByModule.get("inventory")}
                    inventory={inventory}
                    shortcut={shortcutOf("inventory")}
                    size={inventorySize!}
                    style={enter(step++)}
                  />
                  <PendingUpdatesCard inventory={inventory} size={pendingSize!} style={enter(step++)} />
                </>
              ) : null}

              {section.id === "health" ? (
                <>
                  {hasDoctor ? (
                    <DoctorFindingsCard
                      card={cardsByModule.get("doctor")}
                      doctor={doctor}
                      shortcut={shortcutOf("doctor")}
                      size={doctorSize}
                      style={enter(step++)}
                    />
                  ) : null}
                  {hasLogs ? (
                    <RecentRunsCard
                      card={cardsByModule.get("logs")}
                      logs={logs}
                      shortcut={shortcutOf("logs")}
                      size={logsSize}
                      style={enter(step++)}
                    />
                  ) : null}
                </>
              ) : null}

              {section.id === "virtual" ? (
                <>
                  {hasDocker ? (
                    <DockerStateCard
                      enabled={dockerEnabled}
                      containers={containers}
                      shortcut={shortcutOf("docker")}
                      size={dockerSize}
                      style={enter(step++)}
                    />
                  ) : null}
                  {hasQemu ? (
                    <VirtualCard
                      qemu={qemu}
                      shortcut={shortcutOf("qemu")}
                      size={qemuSize}
                      style={enter(step++)}
                    />
                  ) : null}
                  {hasProxmox ? <ProxmoxCard proxmox={proxmox} shortcut={shortcutOf("proxmox")} size={proxmoxSize} style={enter(step++)} /> : null}
                </>
              ) : null}

              {section.id === "network" ? (
                <>
                  {hasTailscale ? (
                    <TailscalePeersCard
                      tailscale={tailscale}
                      shortcut={shortcutOf("tailscale")}
                      size={tailscaleSize}
                      style={enter(step++)}
                    />
                  ) : null}
                  {hasUsers ? (
                    <UsersAccessCard
                      card={cardsByModule.get("user")}
                      users={users}
                      shortcut={shortcutOf("user")}
                      size={usersSize}
                      style={enter(step++)}
                    />
                  ) : null}
                </>
              ) : null}

              {section.id === "service" ? (
                <>
                  {hasSettings ? (
                    <ServiceSecurityCard
                      settings={settings}
                      system={system}
                      shortcut={shortcutOf("settings")}
                      size={serviceSize}
                      style={enter(step++)}
                    />
                  ) : null}
                  {hasAbout ? (
                    <AboutSystemCard
                      system={system}
                      shortcut={shortcutOf("about")}
                      size={aboutSize}
                      style={enter(step++)}
                    />
                  ) : null}
                </>
              ) : null}
            </div>
          </section>
        );
      })}
    </div>
  );
}
