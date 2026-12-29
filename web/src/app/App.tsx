/**
 * Root of the web application (spec 0033, spec 0111).
 *
 * The session decides which screen a path may show (FR-001, FR-003, FR-004):
 * without an account every path leads to `/setup`; with an account and no
 * session, to `/login` with the destination in `history.state`; with a
 * session, `/setup` and `/login` lead to the destination or the dashboard.
 * While the session is being read the page shows the outline of the shell,
 * and when the service does not answer it says so and offers to try again.
 */
import { lazy, Suspense, useEffect, useLayoutEffect, type ComponentType } from "react";
import { Redirect, Route, Router, Switch, useLocation } from "wouter";
import { AppShell } from "../components/shell/AppShell.tsx";
import { ErrorNote, Skeleton } from "../components/ui/misc.tsx";
import { LoginPage } from "../features/auth/LoginPage.tsx";
import { DashboardPage } from "../features/dashboard/DashboardPage.tsx";
import { ofEdition } from "../features/modules/MissingModule.tsx";
import { ModulePage } from "../features/modules/ModulePage.tsx";
import { SettingsPage } from "../features/settings/SettingsPage.tsx";
import { SetupPage } from "../features/setup/SetupPage.tsx";
import { AboutPage } from "../modules/about/AboutPage.tsx";
import { DoctorPage } from "../modules/doctor/DoctorPage.tsx";
import { InventoryPage } from "../modules/inventory/InventoryPage.tsx";
import { ItemPage } from "../modules/inventory/ItemPage.tsx";
import { LogRunPage } from "../modules/logs/LogRunPage.tsx";
import { LogsPage } from "../modules/logs/LogsPage.tsx";
import { MigratePage } from "../modules/migrate/MigratePage.tsx";
import { ApiPage } from "../features/api/ApiPage.tsx";
import { MachinePage } from "../modules/machine/MachinePage.tsx";
import { ofAnsible } from "../modules/ansible/gate.tsx";
import { ofMachines } from "../modules/machines/gate.tsx";
import { ofProxmox } from "../modules/proxmox/gate.tsx";
import { TailscalePage } from "../modules/tailscale/TailscalePage.tsx";
import { TailscalePeerPage } from "../modules/tailscale/TailscalePeerPage.tsx";
import { TailscaleServicePage } from "../modules/tailscale/TailscaleServicePage.tsx";
import { NewUserPage } from "../modules/users/NewUserPage.tsx";
import { UserDetailPage } from "../modules/users/UserDetailPage.tsx";
import { UsersPage } from "../modules/users/UsersPage.tsx";
import { I18nProvider, useI18n } from "../lib/i18n.tsx";

import { navigate, readHistoryState, useBrowserPath, useStripQuery } from "../lib/location.ts";
import { safeNext } from "../lib/validate.ts";
import { AppProvider, useApp } from "./state.tsx";

/**
 * Heavy or edition-specific pages load on their first visit (spec 0094):
 * the first load of every screen has a 400 KB gzip size limit (spec 0033, NFR-005).
 */
function onDemand(load: () => Promise<{ default: ComponentType }>): ComponentType {
  const Page = lazy(load);
  return function OnDemand() {
    return (
      <Suspense
        fallback={
          <div aria-busy="true" className="flex flex-col gap-6">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-24" />
          </div>
        }
      >
        <Page />
      </Suspense>
    );
  };
}
const ProxmoxPage = onDemand(() => import("../modules/proxmox/ProxmoxPage.tsx").then((module) => ({ default: module.ProxmoxPage })));
const ProxmoxServerPage = onDemand(() => import("../modules/proxmox/ProxmoxServerPage.tsx").then((module) => ({ default: module.ProxmoxServerPage })));
const NodePage = onDemand(() => import("../modules/proxmox/NodePage.tsx").then((module) => ({ default: module.NodePage })));
const NodeTaskPage = onDemand(() => import("../modules/proxmox/NodeTaskPage.tsx").then((module) => ({ default: module.NodeTaskPage })));
const GuestDetailPage = onDemand(() => import("../modules/proxmox/GuestDetailPage.tsx").then((module) => ({ default: module.GuestDetailPage })));
const SnapshotDetailPage = onDemand(() => import("../modules/proxmox/SnapshotDetailPage.tsx").then((module) => ({ default: module.SnapshotDetailPage })));
const StorageDetailPage = onDemand(() => import("../modules/proxmox/StorageDetailPage.tsx").then((module) => ({ default: module.StorageDetailPage })));
const DiskDetailPage = onDemand(() => import("../modules/proxmox/DiskDetailPage.tsx").then((module) => ({ default: module.DiskDetailPage })));
const PoolDetailPage = onDemand(() => import("../modules/proxmox/DiskDetailPage.tsx").then((module) => ({ default: module.PoolDetailPage })));
const AccessDetailPage = onDemand(() => import("../modules/proxmox/AccessDetailPage.tsx").then((module) => ({ default: module.AccessDetailPage })));
const FirewallDetailPage = onDemand(() => import("../modules/proxmox/FirewallDetailPage.tsx").then((module) => ({ default: module.FirewallDetailPage })));
const GroupPoolPage = onDemand(() => import("../modules/proxmox/GroupPoolPage.tsx").then((module) => ({ default: module.GroupPoolPage })));
const GroupTagPage = onDemand(() => import("../modules/proxmox/GroupTagPage.tsx").then((module) => ({ default: module.GroupTagPage })));
const ClusterDetailPage = onDemand(() => import("../modules/proxmox/ClusterDetailPage.tsx").then((module) => ({ default: module.ClusterDetailPage })));
const NetworkDetailPage = onDemand(() => import("../modules/proxmox/NetworkDetailPage.tsx").then((module) => ({ default: module.NetworkDetailPage })));
const SnippetDetailPage = onDemand(() => import("../modules/proxmox/SnippetDetailPage.tsx").then((module) => ({ default: module.SnippetDetailPage })));
const BackupDetailPage = onDemand(() => import("../modules/proxmox/BackupDetailPage.tsx").then((module) => ({ default: module.BackupDetailPage })));
const ConnectionEditPage = onDemand(() => import("../modules/proxmox/ConnectionEditPage.tsx").then((module) => ({ default: module.ConnectionEditPage })));
const JobDetailPage = onDemand(() => import("../modules/proxmox/JobDetailPage.tsx").then((module) => ({ default: module.JobDetailPage })));

// Ansible (spec 0109) comes the same way: its texts and its forms are not in the first load.
const AnsiblePage = onDemand(() => import("../modules/ansible/AnsiblePage.tsx").then((module) => ({ default: module.AnsiblePage })));
const AnsibleProjectPage = onDemand(() => import("../modules/ansible/ProjectPage.tsx").then((module) => ({ default: module.ProjectPage })));
const AnsibleHostPage = onDemand(() => import("../modules/ansible/HostPage.tsx").then((module) => ({ default: module.HostPage })));
const AnsiblePlaybookPage = onDemand(() => import("../modules/ansible/PlaybookPage.tsx").then((module) => ({ default: module.PlaybookPage })));
const AnsibleRunPage = onDemand(() => import("../modules/ansible/RunPage.tsx").then((module) => ({ default: module.RunPage })));
const AnsibleModulePage = onDemand(() => import("../modules/ansible/ModulePage.tsx").then((module) => ({ default: module.ModulePage })));
const AnsibleTemplatePage = onDemand(() => import("../modules/ansible/TemplatePage.tsx").then((module) => ({ default: module.TemplatePage })));
const AnsibleSecretPage = onDemand(() => import("../modules/ansible/SecretPage.tsx").then((module) => ({ default: module.SecretPage })));

// QEMU is of one edition only (Omarchy): out of the first load too, to give room to the item of Ansible (spec 0109).
const QemuPage = onDemand(() => import("../modules/qemu/QemuPage.tsx").then((module) => ({ default: module.QemuPage })));
const QemuVmPage = onDemand(() => import("../modules/qemu/QemuVmPage.tsx").then((module) => ({ default: module.QemuVmPage })));

// Docker screens and Swarm resources load on demand so the initial bundle stays under 400 KB gzip (spec 0111, spec 0114).
const DockerPage = onDemand(() => import("../modules/docker/DockerPage.tsx").then((module) => ({ default: module.DockerPage })));
const DockerLogsPage = onDemand(() => import("../modules/docker/LogsPage.tsx").then((module) => ({ default: module.DockerLogsPage })));
const DockerLogHistorySourcesPage = onDemand(() => import("../modules/docker/LogHistorySourcesPage.tsx").then((module) => ({ default: module.LogHistorySourcesPage })));
const DockerLogHistorySourcePage = onDemand(() => import("../modules/docker/LogHistorySourcePage.tsx").then((module) => ({ default: module.LogHistorySourcePage })));
const DockerLogHistoryDayPage = onDemand(() => import("../modules/docker/LogHistoryDayPage.tsx").then((module) => ({ default: module.LogHistoryDayPage })));
const StackEditorPage = onDemand(() => import("../modules/docker/StackEditorPage.tsx").then((module) => ({ default: module.StackEditorPage })));
const StackSourcesPage = onDemand(() => import("../modules/docker/StackSourcesPage.tsx").then((module) => ({ default: module.StackSourcesPage })));
const StacksPage = onDemand(() => import("../modules/docker/StacksPage.tsx").then((module) => ({ default: module.StacksPage })));
const StackMapPage = onDemand(() => import("../modules/docker/StackMapPage.tsx").then((module) => ({ default: module.StackMapPage })));
const DockerResourcePage = onDemand(() => import("../modules/docker/DockerResourcePage.tsx").then((module) => ({ default: module.DockerResourcePage })));
const DockerNodePage = onDemand(() => import("../modules/docker/NodePage.tsx").then((module) => ({ default: module.NodePage })));
const DockerJoinPage = onDemand(() => import("../modules/docker/JoinPage.tsx").then((module) => ({ default: module.JoinPage })));
const DockerCreatePage = onDemand(() => import("../modules/docker/CreatePage.tsx").then((module) => ({ default: module.CreatePage })));
const DockerSecretPage = onDemand(() => import("../modules/docker/SecretPage.tsx").then((module) => ({ default: module.SecretPage })));
const DockerConfigPage = onDemand(() => import("../modules/docker/ConfigPage.tsx").then((module) => ({ default: module.ConfigPage })));

// Tailscale single-credential pages (spec 0117) load on demand to keep the first bundle compact.
const TailscaleCredentialConnectPage = onDemand(() => import("../modules/tailscale/CredentialConnectPage.tsx").then((module) => ({ default: module.CredentialConnectPage })));
const TailscaleCredentialRemovePage = onDemand(() => import("../modules/tailscale/CredentialRemovePage.tsx").then((module) => ({ default: module.CredentialRemovePage })));
const TailscaleNetworkDevicePage = onDemand(() => import("../modules/tailscale/NetworkDevicePage.tsx").then((module) => ({ default: module.NetworkDevicePage })));
const TailscaleNetworkDeviceRemovePage = onDemand(() => import("../modules/tailscale/NetworkDeviceRemovePage.tsx").then((module) => ({ default: module.NetworkDeviceRemovePage })));
const TailscaleNetworkPreparePage = onDemand(() => import("../modules/tailscale/NetworkPreparePage.tsx").then((module) => ({ default: module.NetworkPreparePage })));
const TailscaleNetworkKeyPage = onDemand(() => import("../modules/tailscale/NetworkKeyPage.tsx").then((module) => ({ default: module.NetworkKeyPage })));
const TailscaleEnrollPage = onDemand(() => import("../modules/tailscale/EnrollPage.tsx").then((module) => ({ default: module.EnrollPage })));

// Managed SSH machines pages (spec 0118 & 0119) load on demand.
const MachinesView = onDemand(() => import("../modules/machines/MachinesView.tsx").then((module) => ({ default: module.MachinesView })));
const MachinesRunsView = onDemand(() => import("../modules/machines/MachinesRunsView.tsx").then((module) => ({ default: module.MachinesRunsView })));
const MachinesUpdatePage = onDemand(() => import("../modules/machines/MachinesUpdatePage.tsx").then((module) => ({ default: module.MachinesUpdatePage })));
const MachinesRebootPage = onDemand(() => import("../modules/machines/MachinesRebootPage.tsx").then((module) => ({ default: module.MachinesRebootPage })));
const MachinesAnsibleInventoryPage = onDemand(() => import("../modules/machines/MachinesAnsibleInventoryPage.tsx").then((module) => ({ default: module.MachinesAnsibleInventoryPage })));
const MachineTerminalPage = onDemand(() => import("../modules/machines/MachineTerminalPage.tsx").then((module) => ({ default: module.MachineTerminalPage })));
const MachineUpdatePage = onDemand(() => import("../modules/machines/MachineUpdatePage.tsx").then((module) => ({ default: module.MachineUpdatePage })));
const MachineRebootPage = onDemand(() => import("../modules/machines/MachineRebootPage.tsx").then((module) => ({ default: module.MachineRebootPage })));
const MachineRemoteInitPage = onDemand(() => import("../modules/machines/MachineRemoteInitPage.tsx").then((module) => ({ default: module.MachineRemoteInitPage })));
const MachineRunsPage = onDemand(() => import("../modules/machines/MachineRunsPage.tsx").then((module) => ({ default: module.MachineRunsPage })));
const MachineKeysView = onDemand(() => import("../modules/machines/MachineKeysView.tsx").then((module) => ({ default: module.MachineKeysView })));
const MachineKeyNewPage = onDemand(() => import("../modules/machines/MachineKeyNewPage.tsx").then((module) => ({ default: module.MachineKeyNewPage })));
const MachineNewPage = onDemand(() => import("../modules/machines/MachineNewPage.tsx").then((module) => ({ default: module.MachineNewPage })));
const MachinesImportPage = onDemand(() => import("../modules/machines/MachinesImportPage.tsx").then((module) => ({ default: module.MachinesImportPage })));
const MachinesImportSourcePage = onDemand(() => import("../modules/machines/MachinesImportSourcePage.tsx").then((module) => ({ default: module.MachinesImportSourcePage })));
const MachinesTailscalePage = onDemand(() => import("../modules/machines/MachinesTailscalePage.tsx").then((module) => ({ default: module.MachinesTailscalePage })));
const ManagedMachinePage = onDemand(() => import("../modules/machines/MachinePage.tsx").then((module) => ({ default: module.MachinePage })));
const MachineEditPage = onDemand(() => import("../modules/machines/MachineEditPage.tsx").then((module) => ({ default: module.MachineEditPage })));
const MachineRemovePage = onDemand(() => import("../modules/machines/MachineRemovePage.tsx").then((module) => ({ default: module.MachineRemovePage })));
const MachineTrustPage = onDemand(() => import("../modules/machines/MachineTrustPage.tsx").then((module) => ({ default: module.MachineTrustPage })));
const MachineKeyInstallPage = onDemand(() => import("../modules/machines/MachineKeyInstallPage.tsx").then((module) => ({ default: module.MachineKeyInstallPage })));
const MachineKeyRemovePage = onDemand(() => import("../modules/machines/MachineKeyRemovePage.tsx").then((module) => ({ default: module.MachineKeyRemovePage })));
const MachineTailscalePage = onDemand(() => import("../modules/machines/MachineTailscalePage.tsx").then((module) => ({ default: module.MachineTailscalePage })));

/** Page of each module (spec 0034, spec 0111); a module the edition lacks answers with the missing-module page. */
const MODULE_ROUTES = [
  ["/inventory", ofEdition("inventory", InventoryPage)],
  ["/inventory/list/:status", ofEdition("inventory", InventoryPage)],
  ["/inventory/category/:category/:status?", ofEdition("inventory", InventoryPage)],
  // Screen of one item or bundle (spec 0042, spec 0058, spec 0072).
  ["/inventory/:id", ofEdition("inventory", ItemPage)],
  ["/users", ofEdition("user", UsersPage)],
  // Fixed Users subpages must precede /users/:login (spec 0060, spec 0111).
  ["/users/check", ofEdition("user", UsersPage)],
  ["/users/new", ofEdition("user", NewUserPage)],
  ["/users/:login", ofEdition("user", UserDetailPage)],
  ["/doctor/:tab?", ofEdition("doctor", DoctorPage)],
  ["/logs/:run", ofEdition("logs", LogRunPage)],
  ["/logs", ofEdition("logs", LogsPage)],
  // Tailscale single-credential and item detail pages precede the view route (spec 0111, spec 0117).
  ["/tailscale/credential/connect", ofEdition("tailscale", TailscaleCredentialConnectPage)],
  ["/tailscale/credential/remove", ofEdition("tailscale", TailscaleCredentialRemovePage)],
  ["/tailscale/network/devices/:id/remove", ofEdition("tailscale", TailscaleNetworkDeviceRemovePage)],
  ["/tailscale/network/devices/:id", ofEdition("tailscale", TailscaleNetworkDevicePage)],
  ["/tailscale/network/prepare", ofEdition("tailscale", TailscaleNetworkPreparePage)],
  ["/tailscale/network/key", ofEdition("tailscale", TailscaleNetworkKeyPage)],
  ["/tailscale/enroll", ofEdition("tailscale", TailscaleEnrollPage)],
  ["/tailscale/peers/:peer", ofEdition("tailscale", TailscalePeerPage)],
  ["/tailscale/services/:service", ofEdition("tailscale", TailscaleServicePage)],
  ["/tailscale/:view?", ofEdition("tailscale", TailscalePage)],
  ["/machine/:view?", ofEdition("machine", MachinePage)],
  ["/about", ofEdition("about", AboutPage)],
  // QEMU VM detail page precedes the tab route (spec 0111).
  ["/qemu/vms/:vm", ofEdition("qemu", QemuVmPage)],
  ["/qemu/:tab?", ofEdition("qemu", QemuPage)],
  // Spec 0090, spec 0106, spec 0111: Proxmox servers, sections, nodes, guests and full-page item details.
  ["/proxmox/:connection/node/:node/tasks/:task", ofProxmox(NodeTaskPage)],
  ["/proxmox/:connection/node/:node/:tab?", ofProxmox(NodePage)],
  ["/proxmox/:connection/guests/:vmid/snapshots/:snapshot", ofProxmox(SnapshotDetailPage)],
  ["/proxmox/:connection/guests/:vmid/backups/:node/:volid", ofProxmox(BackupDetailPage)],
  ["/proxmox/:connection/guests/:vmid/:tab?", ofProxmox(GuestDetailPage)],
  ["/proxmox/:connection/storage/:storage", ofProxmox(StorageDetailPage)],
  ["/proxmox/:connection/disks/device/:node/:path", ofProxmox(DiskDetailPage)],
  ["/proxmox/:connection/disks/pool/:pool", ofProxmox(PoolDetailPage)],
  ["/proxmox/:connection/access/:tab/:item", ofProxmox(AccessDetailPage)],
  ["/proxmox/:connection/access/:tab?", ofProxmox(ProxmoxServerPage)],
  ["/proxmox/:connection/firewall/node/:node/:tab/:item", ofProxmox(FirewallDetailPage)],
  ["/proxmox/:connection/firewall/node/:node/:tab?", ofProxmox(ProxmoxServerPage)],
  ["/proxmox/:connection/firewall/guest/:vmid/:tab/:item", ofProxmox(FirewallDetailPage)],
  ["/proxmox/:connection/firewall/guest/:vmid/:tab?", ofProxmox(ProxmoxServerPage)],
  ["/proxmox/:connection/firewall/:tab/:item", ofProxmox(FirewallDetailPage)],
  ["/proxmox/:connection/firewall/:tab?", ofProxmox(ProxmoxServerPage)],
  // Spec 0108: the page of a resource pool and of a tag.
  ["/proxmox/:connection/groups/pools/:pool", ofProxmox(GroupPoolPage)],
  ["/proxmox/:connection/groups/tags/:tag", ofProxmox(GroupTagPage)],
  ["/proxmox/:connection/cluster/:tab/:item", ofProxmox(ClusterDetailPage)],
  ["/proxmox/:connection/cluster/:tab?", ofProxmox(ProxmoxServerPage)],
  ["/proxmox/:connection/network/:node/:iface", ofProxmox(NetworkDetailPage)],
  ["/proxmox/:connection/snippets/:node/:volume", ofProxmox(SnippetDetailPage)],
  ["/proxmox/:connection/backups/:node/:volid", ofProxmox(BackupDetailPage)],
  ["/proxmox/:connection/jobs/:job", ofProxmox(JobDetailPage)],
  // Spec 0120: editing a server, before the section of a server takes the segment.
  ["/proxmox/:connection/connection/edit", ofProxmox(ConnectionEditPage)],
  ["/proxmox/:connection/:section?", ofProxmox(ProxmoxServerPage)],
  ["/proxmox", ofProxmox(ProxmoxPage)],
  // Spec 0109, spec 0111: a machine and a secret precede the environment and the tab of the project.
  ["/ansible/:project/:environment/machines/:host", ofAnsible(AnsibleHostPage)],
  ["/ansible/:project/:environment/secrets/:scope/:secret", ofAnsible(AnsibleSecretPage)],
  ["/ansible/:project/:environment/secrets/:secret", ofAnsible(AnsibleSecretPage)],
  // Spec 0110: a playbook and a run, live or finished.
  ["/ansible/:project/:environment/playbooks/:file", ofAnsible(AnsiblePlaybookPage)],
  ["/ansible/:project/:environment/history/:run", ofAnsible(AnsibleRunPage)],
  // Spec 0113: a module and a template of playbook.
  ["/ansible/:project/:environment/modules/:module", ofAnsible(AnsibleModulePage)],
  ["/ansible/:project/:environment/templates/:template", ofAnsible(AnsibleTemplatePage)],
  ["/ansible/:project/:environment?/:tab?", ofAnsible(AnsibleProjectPage)],
  ["/ansible", ofAnsible(AnsiblePage)],
  // Spec 0118 & 0119: managed SSH machines; fixed subroutes precede /:name.
  ["/machines/keys/new", ofMachines(MachineKeyNewPage)],
  ["/machines/keys", ofMachines(MachineKeysView)],
  ["/machines/runs", ofMachines(MachinesRunsView)],
  ["/machines/update", ofMachines(MachinesUpdatePage)],
  ["/machines/reboot", ofMachines(MachinesRebootPage)],
  ["/machines/ansible-inventory", ofMachines(MachinesAnsibleInventoryPage)],
  ["/machines/new", ofMachines(MachineNewPage)],
  ["/machines/import/:source/:scope/:environment", ofMachines(MachinesImportSourcePage)],
  ["/machines/import/:source/:scope", ofMachines(MachinesImportSourcePage)],
  ["/machines/import/:source", ofMachines(MachinesImportSourcePage)],
  ["/machines/import", ofMachines(MachinesImportPage)],
  ["/machines/tailscale", ofMachines(MachinesTailscalePage)],
  ["/machines/:name/terminal", ofMachines(MachineTerminalPage)],
  ["/machines/:name/update", ofMachines(MachineUpdatePage)],
  ["/machines/:name/reboot", ofMachines(MachineRebootPage)],
  ["/machines/:name/remote-init", ofMachines(MachineRemoteInitPage)],
  ["/machines/:name/runs", ofMachines(MachineRunsPage)],
  ["/machines/:name/edit", ofMachines(MachineEditPage)],
  ["/machines/:name/remove", ofMachines(MachineRemovePage)],
  ["/machines/:name/trust", ofMachines(MachineTrustPage)],
  ["/machines/:name/keys/install", ofMachines(MachineKeyInstallPage)],
  ["/machines/:name/keys/remove", ofMachines(MachineKeyRemovePage)],
  ["/machines/:name/tailscale", ofMachines(MachineTailscalePage)],
  ["/machines/:name", ofMachines(ManagedMachinePage)],
  ["/machines", ofMachines(MachinesView)],
  ["/docker/logs/history/:kind/:ref/:day", ofEdition("docker", DockerLogHistoryDayPage)],
  ["/docker/logs/history/:kind/:ref", ofEdition("docker", DockerLogHistorySourcePage)],
  ["/docker/logs/history", ofEdition("docker", DockerLogHistorySourcesPage)],
  ["/docker/logs/:kind/:ref", ofEdition("docker", DockerLogsPage)],
  ["/docker/stacks/sources", ofEdition("docker", StackSourcesPage)],
  ["/docker/stacks/new", ofEdition("docker", StackEditorPage)],
  // Non-colliding stack item routes allow stacks named "new", "sources" or "item" (spec 0111).
  ["/docker/stacks/item/:name/source/select", ofEdition("docker", StackSourcesPage)],
  ["/docker/stacks/item/:name/source", ofEdition("docker", StacksPage)],
  ["/docker/stacks/item/:name/map", ofEdition("docker", StackMapPage)],
  ["/docker/stacks/item/:name/edit", ofEdition("docker", StackEditorPage)],
  ["/docker/stacks/item/:name", ofEdition("docker", StacksPage)],
  ["/docker/stacks/:name/source/select", ofEdition("docker", StackSourcesPage)],
  ["/docker/stacks/:name/source", ofEdition("docker", StacksPage)],
  ["/docker/stacks/:name/map", ofEdition("docker", StackMapPage)],
  ["/docker/stacks/:name/edit", ofEdition("docker", StackEditorPage)],
  ["/docker/stacks/:name", ofEdition("docker", StacksPage)],
  // Full-page Docker Swarm and resource routes (spec 0111, spec 0114).
  ["/docker/swarm/join", ofEdition("docker", DockerJoinPage)],
  ["/docker/nodes/item/:id", ofEdition("docker", DockerNodePage)],
  ["/docker/nodes/:id", ofEdition("docker", DockerNodePage)],
  ["/docker/networks/new", ofEdition("docker", DockerCreatePage)],
  ["/docker/networks/item/:id", ofEdition("docker", DockerResourcePage)],
  ["/docker/networks/:id", ofEdition("docker", DockerResourcePage)],
  ["/docker/volumes/new", ofEdition("docker", DockerCreatePage)],
  ["/docker/volumes/item/:id", ofEdition("docker", DockerResourcePage)],
  ["/docker/volumes/:id", ofEdition("docker", DockerResourcePage)],
  ["/docker/secrets/new", ofEdition("docker", DockerCreatePage)],
  ["/docker/secrets/item/:id", ofEdition("docker", DockerSecretPage)],
  ["/docker/secrets/:id", ofEdition("docker", DockerSecretPage)],
  ["/docker/configs/new", ofEdition("docker", DockerCreatePage)],
  ["/docker/configs/item/:id", ofEdition("docker", DockerConfigPage)],
  ["/docker/configs/:id", ofEdition("docker", DockerConfigPage)],
  ["/docker/containers/item/:id", ofEdition("docker", DockerResourcePage)],
  ["/docker/containers/:id", ofEdition("docker", DockerResourcePage)],
  ["/docker/services/item/:id", ofEdition("docker", DockerResourcePage)],
  ["/docker/services/:id", ofEdition("docker", DockerResourcePage)],
  ["/docker/images/item/:id", ofEdition("docker", DockerResourcePage)],
  ["/docker/images/:id", ofEdition("docker", DockerResourcePage)],
  ["/docker/:view?", ofEdition("docker", DockerPage)],
] as const;

function RedirectWithState({ to, state }: { to: string; state?: Record<string, unknown> | null }) {
  useLayoutEffect(() => {
    navigate(to, { replace: true, state: state ?? null });
  }, [to, state]);
  return null;
}

function BootSkeleton() {
  const { t } = useI18n();
  return (
    <div role="status" aria-label={t("app.loading")} className="grid min-h-dvh grid-rows-[var(--topbar)_minmax(0,1fr)] lg:grid-cols-[var(--sidebar)_minmax(0,1fr)]">
      <div className="border-b border-rule bg-paper-2 lg:col-span-2" />
      <div className="hidden flex-col gap-2 border-r border-rule bg-paper-2 p-3 lg:flex">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-9" />
        ))}
      </div>
      <div className="flex flex-col gap-6 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40" />
      </div>
    </div>
  );
}

function Unreachable() {
  const { t } = useI18n();
  const { refresh } = useApp();
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <ErrorNote message={t("app.unreachable")} hint={t("app.unreachableHint")} retryLabel={t("app.retry")} onRetry={() => void refresh()} />
    </main>
  );
}

function Screens() {
  const { boot, session, expired, lostAt } = useApp();
  const [path] = useLocation();

  useStripQuery(path);

  useEffect(() => {
    document.title = "SetupVibe";
  }, []);

  if (boot === "loading") return <BootSkeleton />;
  if (boot === "error" || !session) return <Unreachable />;

  if (session.setupRequired) return path === "/setup" ? <SetupPage /> : <Redirect to="/setup" replace />;
  if (!session.authenticated) {
    if (path === "/login") return <LoginPage />;
    if (path === "/setup") return <Redirect to="/login" replace />;
    const from = safeNext(expired && lostAt ? lostAt : path);
    return <RedirectWithState to="/login" state={from !== "/" ? { next: from } : null} />;
  }
  if (path === "/login") {
    const state = readHistoryState();
    const next = typeof state?.next === "string" ? state.next : undefined;
    return <Redirect to={safeNext(next)} replace />;
  }
  if (path === "/setup") return <Redirect to="/" replace />;

  return (
    <AppShell>
      <Switch>
        <Route path="/" component={DashboardPage} />
        <Route path="/settings/:view?" component={SettingsPage} />
        {/* Spec 0048: open on every edition; without a migration to do it says so. */}
        <Route path="/migrate" component={MigratePage} />
        {/* Spec 0050: the API explorer; not under /api, which belongs to the service. */}
        <Route path="/api-docs" component={ApiPage} />
        {MODULE_ROUTES.map(([routePath, page]) => (
          <Route key={routePath} path={routePath} component={page} />
        ))}
        <Route component={ModulePage} />
      </Switch>
    </AppShell>
  );
}

export function App() {
  return (
    <I18nProvider>
      <AppProvider>
        <Router hook={useBrowserPath}>
          <Screens />
        </Router>
      </AppProvider>
    </I18nProvider>
  );
}
