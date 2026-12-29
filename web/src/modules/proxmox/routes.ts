/**
 * Path-only address builders and shared page messages for the Proxmox web
 * module (spec 0111, Lote U3).
 *
 * Every Proxmox server, section, tab and item detail has its own path with no
 * query string. Every dynamic segment is encoded with `encodeURIComponent` and
 * decoded with `decodeSegment` so identifiers with `/`, `:` or spaces open
 * directly without error.
 */
import { addWebMessages } from "../../i18n/web-messages.ts";
import type { ProxmoxDiskPool } from "../../lib/types.ts";
import type { AccessTab } from "./access.ts";
import type { ClusterTab } from "./cluster.ts";
import type { FirewallScope, FirewallTab } from "./firewall.ts";
import type { NodeTab } from "./node.ts";

addWebMessages({
  "pt-BR": {
    "pve.sec.overview": "Visão geral",
    "pve.sec.storage": "Armazenamentos",
    "pve.sec.disks": "Discos",
    "pve.sec.access": "Acesso",
    "pve.sec.firewall": "Firewall",
    "pve.sec.cluster": "Cluster",
    "pve.sec.network": "Rede",
    "pve.sec.images": "Imagens",
    "pve.sec.snippets": "Cloud-init",
    "pve.sec.backups": "Backups",
    "pve.sec.jobs": "Agendamentos",
    "pve.sec.pick": "Seção do servidor",
    "pve.sec.tabs": "Seções de {name}",
    "pve.sec.group": "{group} de {name}",
    "pve.tm.warn": "{name} é esta máquina, onde o SetupVibe roda: este painel cai. Desligada, ela só volta pelo painel do Proxmox.",
    "pve.tm.type": "Digite {name} para confirmar",
    "pve.srv.missing": "Servidor não encontrado",
    "pve.srv.missingBody": "Não há servidor Proxmox cadastrado com o nome {name}.",
    "pve.srv.back": "Voltar a {name}",
    "pve.gt.tabs": "Seções de {name}",
    "pve.gt.pick": "Seção da máquina",
    "pve.gt.tab.summary": "Resumo",
    "pve.gt.tab.history": "Histórico",
    "pve.gt.tab.snapshots": "Snapshots",
    "pve.gt.tab.backups": "Backups",
    "pve.dt.back": "Voltar",
    "pve.dt.details": "Detalhes",
    "pve.dt.notFound.storage": "Armazenamento não encontrado",
    "pve.dt.notFound.disk": "Disco não encontrado",
    "pve.dt.notFound.pool": "Pool não encontrado",
    "pve.dt.notFound.access": "Item de acesso não encontrado",
    "pve.dt.notFound.firewall": "Item de firewall não encontrado",
    "pve.dt.notFound.cluster": "Item do cluster não encontrado",
    "pve.dt.notFound.network": "Interface de rede não encontrada",
    "pve.dt.notFound.snippet": "Arquivo de cloud-init não encontrado",
    "pve.dt.notFound.backup": "Backup não encontrado",
    "pve.dt.notFound.job": "Agendamento não encontrado",
    "pve.dt.notFound.task": "Tarefa não encontrada",
    "pve.dt.notFound.snapshot": "Snapshot não encontrado",
    "pve.dt.notFoundBody": "O item {id} não está disponível em {name}.",
  },
  en: {
    "pve.sec.overview": "Overview",
    "pve.sec.storage": "Storage",
    "pve.sec.disks": "Disks",
    "pve.sec.access": "Access",
    "pve.sec.firewall": "Firewall",
    "pve.sec.cluster": "Cluster",
    "pve.sec.network": "Network",
    "pve.sec.images": "Images",
    "pve.sec.snippets": "Cloud-init",
    "pve.sec.backups": "Backups",
    "pve.sec.jobs": "Schedules",
    "pve.sec.pick": "Server section",
    "pve.sec.tabs": "Sections of {name}",
    "pve.sec.group": "{group} of {name}",
    "pve.tm.warn": "{name} is this machine, where SetupVibe runs: this panel goes down. Once off, it only comes back from the Proxmox panel.",
    "pve.tm.type": "Type {name} to confirm",
    "pve.srv.missing": "Server not found",
    "pve.srv.missingBody": "There is no Proxmox server named {name}.",
    "pve.srv.back": "Back to {name}",
    "pve.gt.tabs": "Sections of {name}",
    "pve.gt.pick": "Machine section",
    "pve.gt.tab.summary": "Summary",
    "pve.gt.tab.history": "History",
    "pve.gt.tab.snapshots": "Snapshots",
    "pve.gt.tab.backups": "Backups",
    "pve.dt.back": "Back",
    "pve.dt.details": "Details",
    "pve.dt.notFound.storage": "Storage not found",
    "pve.dt.notFound.disk": "Disk not found",
    "pve.dt.notFound.pool": "Pool not found",
    "pve.dt.notFound.access": "Access item not found",
    "pve.dt.notFound.firewall": "Firewall item not found",
    "pve.dt.notFound.cluster": "Cluster item not found",
    "pve.dt.notFound.network": "Network interface not found",
    "pve.dt.notFound.snippet": "Cloud-init file not found",
    "pve.dt.notFound.backup": "Backup not found",
    "pve.dt.notFound.job": "Backup job not found",
    "pve.dt.notFound.task": "Task not found",
    "pve.dt.notFound.snapshot": "Snapshot not found",
    "pve.dt.notFoundBody": "The item {id} is not available in {name}.",
  },
});

const enc = (value: string | number) => encodeURIComponent(String(value));

export const SERVER_SECTIONS = [
  "overview",
  "groups",
  "storage",
  "disks",
  "access",
  "firewall",
  "cluster",
  "network",
  "images",
  "snippets",
  "backups",
  "jobs",
] as const;

export type ServerSection = (typeof SERVER_SECTIONS)[number];

export const GUEST_TABS = ["summary", "history", "snapshots", "backups"] as const;
export type GuestTab = (typeof GUEST_TABS)[number];

/** Address of a server overview or one of its section pages. */
export function serverHref(connection: string, section: ServerSection = "overview"): string {
  const base = `/proxmox/${enc(connection)}`;
  return section === "overview" ? base : `${base}/${section}`;
}

// Spec 0120: the words of the edition of a server, here because the card and the page of the server link to it.
addWebMessages({
  "pt-BR": {
    "pve.ed.title": "Editar {name}",
    "pve.ed.of": "Editar servidor {name}",
    "pve.ed.short": "Editar",
    "pve.ed.form": "Editar servidor",
    "pve.ed.lead": "Troque o endereço, o token ou a verificação do certificado. O nome não muda, porque guarda o histórico e os endereços deste servidor.",
    "pve.ed.secretKeep": "Deixe vazio para manter o segredo atual.",
    "pve.ed.tokenGoes": "O token guardado passa a ser enviado para {url}.",
    "pve.ed.nothing": "Nada mudou. Altere um campo para salvar.",
    "pve.ed.notSaved": "Nada foi salvo.",
    "pve.ed.save": "Salvar",
    "pve.ed.saveAnyway": "Salvar assim mesmo",
    "pve.ed.failed": "Não foi possível salvar o servidor. Tente de novo.",
    "pve.ed.session": "Só quem entrou pelo painel pode trocar o endereço, o segredo ou desligar a verificação. Entre de novo e repita.",
    "pve.ed.local": "Um servidor local não tem o que editar.",
    "pve.ed.localBody": "Ele usa o pvesh desta máquina, sem endereço, token ou certificado.",
  },
  en: {
    "pve.ed.title": "Edit {name}",
    "pve.ed.of": "Edit server {name}",
    "pve.ed.short": "Edit",
    "pve.ed.form": "Edit server",
    "pve.ed.lead": "Change the address, the token or the certificate check. The name does not change, because it keeps the history and the addresses of this server.",
    "pve.ed.secretKeep": "Leave it empty to keep the current secret.",
    "pve.ed.tokenGoes": "The stored token will be sent to {url}.",
    "pve.ed.nothing": "Nothing changed. Change a field to save.",
    "pve.ed.notSaved": "Nothing was saved.",
    "pve.ed.save": "Save",
    "pve.ed.saveAnyway": "Save anyway",
    "pve.ed.failed": "Could not save the server. Try again.",
    "pve.ed.session": "Only someone signed in to the panel can change the address, the secret or turn the check off. Sign in again and repeat.",
    "pve.ed.local": "A local server has nothing to edit.",
    "pve.ed.localBody": "It uses pvesh on this machine, without an address, a token or a certificate.",
  },
});

/** Address of the page that edits a server (spec 0120); `connection` is a fixed word, so no section takes it. */
export const connectionEditHref = (connection: string): string => `/proxmox/${enc(connection)}/connection/edit`;

/** Address of the page of a resource pool (spec 0108). */
export function groupPoolHref(connection: string, pool: string): string {
  return `/proxmox/${enc(connection)}/groups/pools/${enc(pool)}`;
}

/** Address of the page of the machines with a tag (spec 0108). */
export function groupTagHref(connection: string, tag: string): string {
  return `/proxmox/${enc(connection)}/groups/tags/${enc(tag)}`;
}

/** Address of a defined storage detail page. */
export function storageDetailHref(connection: string, name: string): string {
  return `/proxmox/${enc(connection)}/storage/${enc(name)}`;
}

/** Address of a physical disk detail page. */
export function diskDetailHref(connection: string, node: string, path: string): string {
  return `/proxmox/${enc(connection)}/disks/device/${enc(node)}/${enc(path)}`;
}

/** Connection-local identifier for a disk pool. */
export function poolLocalKey(pool: Pick<ProxmoxDiskPool, "node" | "kind" | "volumeGroup" | "name">): string {
  return [pool.node, pool.kind, ...(pool.volumeGroup ? [pool.volumeGroup] : []), pool.name].join("/");
}

/** Address of a disk pool detail page. */
export function poolDetailHref(connection: string, pool: Pick<ProxmoxDiskPool, "node" | "kind" | "volumeGroup" | "name">): string {
  return `/proxmox/${enc(connection)}/disks/pool/${enc(poolLocalKey(pool))}`;
}

/** Address of an access tab page. */
export function accessTabHref(connection: string, tab: AccessTab): string {
  return `/proxmox/${enc(connection)}/access/${tab}`;
}

/** Address of an access item detail page. */
export function accessItemHref(connection: string, tab: AccessTab, id: string): string {
  return `/proxmox/${enc(connection)}/access/${tab}/${enc(id)}`;
}

function firewallScopePrefix(scope: FirewallScope): string {
  if (scope.kind === "node") return `/node/${enc(scope.node)}`;
  if (scope.kind === "guest") return `/guest/${enc(scope.vmid)}`;
  return "";
}

/** Address of a firewall scope and tab page. */
export function firewallTabHref(connection: string, scope: FirewallScope, tab: FirewallTab): string {
  return `/proxmox/${enc(connection)}/firewall${firewallScopePrefix(scope)}/${tab}`;
}

/** Address of a firewall item detail page. */
export function firewallItemHref(connection: string, scope: FirewallScope, tab: Exclude<FirewallTab, "options">, id: string): string {
  return `/proxmox/${enc(connection)}/firewall${firewallScopePrefix(scope)}/${tab}/${enc(id)}`;
}

/** Address of a cluster tab page. */
export function clusterTabHref(connection: string, tab: ClusterTab): string {
  return `/proxmox/${enc(connection)}/cluster/${tab}`;
}

/** Address of a cluster item detail page. */
export function clusterItemHref(connection: string, tab: Exclude<ClusterTab, "options">, id: string): string {
  return `/proxmox/${enc(connection)}/cluster/${tab}/${enc(id)}`;
}

/** Address of a network interface detail page. */
export function networkDetailHref(connection: string, node: string, iface: string): string {
  return `/proxmox/${enc(connection)}/network/${enc(node)}/${enc(iface)}`;
}

/** Address of a cloud-init snippet detail page. */
export function snippetDetailHref(connection: string, node: string, volume: string): string {
  return `/proxmox/${enc(connection)}/snippets/${enc(node)}/${enc(volume)}`;
}

/** Address of a backup detail page (server-wide or guest-scoped). */
export function backupDetailHref(connection: string, node: string, volid: string, vmid?: number): string {
  if (vmid !== undefined) return `/proxmox/${enc(connection)}/guests/${enc(vmid)}/backups/${enc(node)}/${enc(volid)}`;
  return `/proxmox/${enc(connection)}/backups/${enc(node)}/${enc(volid)}`;
}

/** Address of a backup job detail page. */
export function jobDetailHref(connection: string, id: string): string {
  return `/proxmox/${enc(connection)}/jobs/${enc(id)}`;
}

/** Address of a node page or one of its tabs. */
export function nodeTabHref(connection: string, node: string, tab: NodeTab = "summary"): string {
  const base = `/proxmox/${enc(connection)}/node/${enc(node)}`;
  return tab === "summary" ? base : `${base}/${tab}`;
}

/** Address of a node task detail page. */
export function nodeTaskHref(connection: string, node: string, upid: string): string {
  return `/proxmox/${enc(connection)}/node/${enc(node)}/tasks/${enc(upid)}`;
}

/** Address of a guest page or one of its tabs. */
export function guestTabHref(connection: string, vmid: number | string, tab: GuestTab = "summary"): string {
  const base = `/proxmox/${enc(connection)}/guests/${enc(vmid)}`;
  return tab === "summary" ? base : `${base}/${tab}`;
}

/** Address of a guest snapshot detail page. */
export function snapshotDetailHref(connection: string, vmid: number | string, name: string): string {
  return `/proxmox/${enc(connection)}/guests/${enc(vmid)}/snapshots/${enc(name)}`;
}
