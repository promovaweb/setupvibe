/**
 * One Proxmox server and each of its sections (`/proxmox/:connection` and
 * `/proxmox/:connection/:section`, spec 0111, Lote U3).
 *
 * Replaces the single giant page that loaded all ten sections at once: each
 * section has its own URL and only reads its own data. On desktop a strip of
 * tab links switches sections; on phones (< 40rem) a `<select>` keeps section
 * switching at hand without horizontal scroll. The key `u` reads again.
 */
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, FilterX, Pencil, PlugZap, Plus, RefreshCw, SearchX, Trash2, TriangleAlert, ShieldAlert } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { FilterBar } from "../../components/state/FilterBar.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, tabId, useTabsId } from "../../components/ui/tabs.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { ProxmoxData, ProxmoxImagesData } from "../../lib/types.ts";
import { decodeSegment, useScreenState } from "../../lib/url.ts";
import { AccessSection, type LoadAccess } from "./AccessSection.tsx";
import { BackupSection, type LoadBackups } from "./BackupSection.tsx";
import { ClusterSection } from "./ClusterSection.tsx";
import type { ReadCluster } from "./cluster.ts";
import { ConnectionRemoveDialog, ConnectionTestDialog } from "./ConnectionCard.tsx";
import { DiskSection } from "./DiskSection.tsx";
import type { ReadDisks } from "./disks.ts";
import { FirewallSection, type LoadFirewall } from "./FirewallSection.tsx";
import type { FirewallScope, FirewallTab } from "./firewall.ts";
import { GuestActionDialog, type GuestAsk } from "./GuestActionDialog.tsx";
import { GuestCreateForm } from "./GuestCreateForm.tsx";
import { GroupActions, useGuestSelection } from "./BulkBar.tsx";
import { GroupSection } from "./GroupSection.tsx";
import type { ReadGroups } from "./groups.ts";
import { GuestList, usePhone } from "./GuestList.tsx";
import { ImageSection } from "./ImageSection.tsx";
import { JobSection, type LoadJobs } from "./JobSection.tsx";
import { Meta } from "./Meta.tsx";
import { NetworkSection, type LoadNetwork } from "./NetworkSection.tsx";
import { NodeItem, ProxmoxSkeleton, StorageItem } from "./ProxmoxPage.tsx";
import { SnippetSection, type LoadSnippets } from "./SnippetSection.tsx";
import { StorageSection, type LoadStorages } from "./StorageSection.tsx";
import { failureKey, guestRows, guestStateKey, type CreateKind } from "./model.ts";
import { SERVER_SECTIONS, connectionEditHref, serverHref, type ServerSection } from "./routes.ts";

const STATES = ["running", "stopped", "paused", "suspended", "unknown"] as const;

const SECTION_ICONS: Record<ServerSection, string> = {
  overview: "details",
  groups: "bundles",
  storage: "storage",
  disks: "disk",
  access: "security",
  firewall: "security",
  cluster: "stacks",
  network: "network",
  images: "download",
  snippets: "logs",
  backups: "history",
  jobs: "runs",
};

interface ParsedServerPath {
  section: ServerSection;
  accessTab?: string;
  clusterTab?: string;
  firewallScope?: FirewallScope;
  firewallTab?: FirewallTab;
}

function parseServerSubpath(path: string, connection: string): ParsedServerPath {
  const prefix = `/proxmox/${encodeURIComponent(connection)}`;
  const rawRest = path.startsWith(prefix) ? path.slice(prefix.length) : path.replace(/^\/proxmox\/[^/]+/, "");
  const segments = rawRest.split("/").filter(Boolean).map((s) => decodeSegment(s));
  const first = segments[0];
  if (!first || !(SERVER_SECTIONS as readonly string[]).includes(first)) return { section: "overview" };
  const section = first as ServerSection;
  if (section === "access") return { section, accessTab: segments[1] };
  if (section === "cluster") return { section, clusterTab: segments[1] };
  if (section === "firewall") {
    if (segments[1] === "node" && segments[2]) {
      return { section, firewallScope: { kind: "node", node: segments[2] }, firewallTab: segments[3] as FirewallTab | undefined };
    }
    if (segments[1] === "guest" && segments[2] && /^\d+$/.test(segments[2])) {
      return { section, firewallScope: { kind: "guest", vmid: Number(segments[2]) }, firewallTab: segments[3] as FirewallTab | undefined };
    }
    return { section, firewallScope: { kind: "cluster" }, firewallTab: segments[1] as FirewallTab | undefined };
  }
  return { section };
}

interface ProxmoxServerPageProps {
  connection?: string;
  load?(): Promise<ProxmoxData>;
  loadNetwork?: LoadNetwork;
  loadStorages?: LoadStorages;
  loadAccess?: LoadAccess;
  loadFirewall?: LoadFirewall;
  loadCluster?: ReadCluster;
  loadDisks?: ReadDisks;
  loadBackups?: LoadBackups;
  loadImages?(connection: string): Promise<ProxmoxImagesData>;
  loadSnippets?: LoadSnippets;
  loadJobs?: LoadJobs;
  /** The reads of the pools, the tags and the actions on a group (spec 0108). */
  loadGroups?: ReadGroups;
}

export function ProxmoxServerPage({
  connection: givenConnection,
  load = api.proxmox,
  loadNetwork,
  loadStorages,
  loadAccess,
  loadFirewall,
  loadCluster,
  loadDisks,
  loadBackups,
  loadImages,
  loadSnippets,
  loadJobs,
  loadGroups,
}: ProxmoxServerPageProps) {
  const { t } = useI18n();
  const [path, navigate] = useLocation();
  const params = useParams<{ connection?: string }>();
  const screen = useScreenState();
  const phone = usePhone();
  const tabsId = useTabsId();

  const connection = givenConnection ?? decodeSegment(params.connection);
  const parsed = parseServerSubpath(path, connection);
  const { section } = parsed;

  const data = useResource(load, []);
  const [turn, setTurn] = useState(0);
  const reload = () => {
    data.reload();
    setTurn((value) => value + 1);
  };
  const [testing, setTesting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [ask, setAsk] = useState<GuestAsk>();
  const [creating, setCreating] = useState<CreateKind>();

  const server = useMemo(() => data.data?.connections.find((entry) => entry.name === connection), [data.data, connection]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "u") reload();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // On desktop/tablet keep the active section tab scrolled into view inside the strip.
  useEffect(() => {
    const open = document.getElementById(tabId(tabsId, section));
    const strip = open?.closest<HTMLElement>("[data-proxmox-tabs]");
    if (open && strip && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = open.offsetLeft - (strip.clientWidth - open.offsetWidth) / 2;
  }, [tabsId, section]);

  const guests = useMemo(() => (server ? guestRows([server]) : []), [server]);
  const nodes = server?.nodes ?? [];
  const storage = server?.storage ?? [];
  const nodeNames = [...new Set(nodes.map((node) => node.name))].sort();
  const filter = { q: (screen.get("q") ?? "").trim().toLowerCase(), node: screen.get("node") ?? "", type: screen.get("type") ?? "", state: screen.get("state") ?? "" };
  const visible = guests.filter(
    (guest) =>
      (!filter.q || guest.name.toLowerCase().includes(filter.q) || String(guest.vmid).includes(filter.q)) &&
      (!filter.node || guest.node === filter.node) &&
      (!filter.type || guest.type === filter.type) &&
      (!filter.state || guestStateKey(guest.status) === `pve.state.${filter.state}`),
  );
  const picked = useGuestSelection(guests);
  const running = guests.filter((guest) => guest.status === "running").length;
  const online = nodes.filter((node) => node.status === "online").length;

  const choice = (name: "node" | "type" | "state", label: string, all: string, options: ReadonlyArray<readonly [value: string, label: string]>) => (
    <Select aria-label={label} value={filter[name]} onChange={(event) => screen.set({ [name]: event.target.value })} className="w-full sm:w-auto">
      <option value="">{all}</option>
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </Select>
  );

  const sectionContent = server ? (
    server.error ? (
      <div className="flex flex-col gap-gutter">
        <div className="flex items-start gap-2 rounded-lg border border-error-line bg-error-soft p-4 text-sm text-error">
          <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="font-medium">{t(failureKey(server.error.kind, server.error.reason))}</p>
            <p className="text-ink-2">{t(`${failureKey(server.error.kind, server.error.reason)}.fix`)}</p>
          </div>
        </div>
      </div>
    ) : section === "overview" ? (
      <div className="flex flex-col gap-gutter">
        {server.mode === "api" && !server.tlsVerify ? (
          <Alert variant="warning">
            <ShieldAlert aria-hidden="true" />
            <AlertDescription>{t("pve.tls.warn")}</AlertDescription>
          </Alert>
        ) : null}
        <SummaryStrip
          label={t("pve.summary")}
          style={enter(1)}
          className="enter-rise"
          figures={[
            { label: t("pve.nodes"), icon: conceptIcon("host"), value: `${online}/${nodes.length}`, detail: t("pve.sum.online"), tone: online < nodes.length ? "warn" : "ok" },
            { label: t("pve.guests"), icon: conceptIcon("vm"), value: `${running}/${guests.length}`, detail: t("pve.sum.running") },
            { label: t("pve.storage"), icon: conceptIcon("storage"), value: storage.length, detail: t("pve.sum.storage", { n: storage.filter((entry) => entry.active).length }) },
          ]}
        />
        {nodes.length ? (
          <Panel aria-labelledby="sv-pve-nodes" style={enter(2)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-nodes" title={t("pve.nodes")} icon={conceptIcon("host")} />
            <ul className="grid gap-3 p-4 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
              {nodes.map((node) => (
                <NodeItem key={node.name} connection={server.name} node={node} />
              ))}
            </ul>
          </Panel>
        ) : null}
        <Panel aria-labelledby="sv-pve-guests" style={enter(3)} className="enter-rise h-auto">
          <PanelHeader id="sv-pve-guests" title={t("pve.guests")} icon={conceptIcon("vm")}>
            <div className="flex flex-wrap gap-2">
              {(["vm", "ct"] as const).map((kind) => (
                <Button key={kind} onClick={() => setCreating(kind)}>
                  <Plus size={16} aria-hidden="true" />
                  {t(`pve.cr.new.${kind}`)}
                </Button>
              ))}
            </div>
          </PanelHeader>
          {guests.length ? (
            <div className="px-4 pt-3">
              <FilterBar param="q" label={t("pve.filter.text")} placeholder={t("pve.filter.text")} aside={t("pve.count", { n: visible.length, m: guests.length })}>
                {choice("node", t("pve.filter.node"), t("pve.filter.allNodes"), nodeNames.map((name) => [name, name] as const))}
                {choice("type", t("pve.filter.type"), t("pve.filter.allTypes"), [["vm", t("pve.type.vm")], ["lxc", t("pve.type.lxc")]])}
                {choice("state", t("pve.filter.state"), t("pve.filter.allStates"), STATES.map((value) => [value, t(`pve.state.${value}`)] as const))}
              </FilterBar>
            </div>
          ) : null}
          {guests.length ? (
            <div className="px-4 pt-3">
              <GroupActions connection={server.name} marked={picked.marked} read={loadGroups} onClear={picked.clear} onChanged={reload} />
            </div>
          ) : null}
          {visible.length ? (
            <GuestList rows={visible} onAction={setAsk} selection={picked.grid} />
          ) : (
            <EmptyNote
              framed={false}
              className="p-4"
              icon={guests.length ? SearchX : conceptIcon("vmStopped")}
              title={t(guests.length ? "pve.noMatch" : "pve.noGuests")}
              body={t(guests.length ? "pve.noMatchBody" : "pve.noGuestsBody")}
              action={
                guests.length ? (
                  <Button onClick={() => screen.set({ q: null, node: null, type: null, state: null })}>
                    <FilterX size={16} aria-hidden="true" />
                    {t("pve.filter.clear")}
                  </Button>
                ) : undefined
              }
            />
          )}
        </Panel>
      </div>
    ) : section === "groups" ? (
      <GroupSection connection={server.name} turn={turn} order={2} onChanged={reload} read={loadGroups} />
    ) : section === "storage" ? (
      <StorageSection connection={server.name} nodes={server.nodes.map((node) => node.name)} turn={turn} order={2} onChanged={reload} load={loadStorages}>
        {server.storage.length ? (
          <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
            {server.storage.map((entry) => (
              <StorageItem key={`${entry.node}/${entry.name}`} storage={entry} />
            ))}
          </ul>
        ) : null}
      </StorageSection>
    ) : section === "disks" ? (
      <DiskSection connection={server.name} places={server} turn={turn} order={2} onChanged={reload} load={loadDisks} />
    ) : section === "access" ? (
      <AccessSection connection={server.name} places={server} tab={parsed.accessTab} turn={turn} order={2} onChanged={reload} load={loadAccess} />
    ) : section === "firewall" ? (
      <FirewallSection connection={server.name} places={server} scope={parsed.firewallScope} tab={parsed.firewallTab} turn={turn} order={2} onChanged={reload} load={loadFirewall} />
    ) : section === "cluster" ? (
      <ClusterSection connection={server.name} places={server} tab={parsed.clusterTab} turn={turn} order={2} onChanged={reload} load={loadCluster} />
    ) : section === "network" ? (
      <NetworkSection connection={server.name} turn={turn} order={2} onChanged={reload} load={loadNetwork} />
    ) : section === "images" ? (
      <ImageSection connection={server.name} places={server} turn={turn} order={2} onChanged={reload} load={loadImages} />
    ) : section === "snippets" ? (
      <SnippetSection connection={server.name} mode={server.mode} places={server} turn={turn} order={2} onChanged={reload} load={loadSnippets} />
    ) : section === "backups" ? (
      <BackupSection connection={server.name} places={server} turn={turn} order={2} onChanged={reload} load={loadBackups} />
    ) : (
      <JobSection connection={server.name} places={server} turn={turn} order={2} onChanged={reload} load={loadJobs} />
    )
  ) : null;

  return (
    <>
      <PageHeader
        title={connection}
        icon={conceptIcon("proxmox")}
        meta={
          server ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
              <StatusBadge tone={server.error ? "error" : "ok"}>{t(server.error ? "pve.c.failed" : "pve.c.connected")}</StatusBadge>
              <Meta items={[server.url ?? t("pve.mode.local"), server.version ? `Proxmox VE ${server.version}` : null]} />
            </div>
          ) : undefined
        }
        actions={
          <>
            <Button asChild>
              <Link href="/proxmox">
                <ArrowLeft size={16} aria-hidden="true" />
                <ActionText>{t("pve.back")}</ActionText>
              </Link>
            </Button>
            {server ? (
              <>
                <Button aria-label={t("pve.testOf", { name: server.name })} onClick={() => setTesting(true)}>
                  <PlugZap size={16} aria-hidden="true" />
                  <ActionText>{t("pve.test")}</ActionText>
                </Button>
                {server.mode === "api" ? (
                  <Button asChild>
                    <Link href={connectionEditHref(server.name)} aria-label={t("pve.ed.of", { name: server.name })}>
                      <Pencil size={16} aria-hidden="true" />
                      <ActionText>{t("pve.ed.short")}</ActionText>
                    </Link>
                  </Button>
                ) : null}
                <Button onClick={reload}>
                  <RefreshCw size={16} aria-hidden="true" />
                  <ActionText>{t("mod.reload")}</ActionText>
                </Button>
                <Button variant="danger" aria-label={t("pve.removeOf", { name: server.name })} onClick={() => setRemoving(true)}>
                  <Trash2 size={16} aria-hidden="true" />
                  <ActionText>{t("pve.removeShort")}</ActionText>
                </Button>
              </>
            ) : null}
          </>
        }
      />
      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={!!data.data}
        skeleton={<ProxmoxSkeleton />}
        error={t("pve.error")}
        errorHint={t("pve.errorHint")}
        onRetry={data.reload}
      >
        {server ? (
          phone ? (
            <div className="flex min-w-0 flex-col gap-gutter">
              <Field label={t("pve.sec.pick")} reserve={false}>
                {(tie) => (
                  <Select {...tie} value={section} onChange={(event) => navigate(serverHref(connection, event.target.value as ServerSection))}>
                    {SERVER_SECTIONS.map((id) => (
                      <option key={id} value={id}>
                        {t(`pve.sec.${id}`)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              {sectionContent}
            </div>
          ) : (
            <div className="flex min-w-0 flex-col gap-gutter">
              <div style={enter(1)} className="enter-rise min-w-0">
                <Tabs
                  base={tabsId}
                  marker="data-proxmox-tabs"
                  label={t("pve.sec.tabs", { name: connection })}
                  value={section}
                  items={SERVER_SECTIONS.map((id) => ({
                    id,
                    label: t(`pve.sec.${id}`),
                    href: serverHref(connection, id),
                    icon: conceptIcon(SECTION_ICONS[id]),
                  }))}
                />
              </div>
              <TabPanel base={tabsId} value={section}>
                {sectionContent}
              </TabPanel>
            </div>
          )
        ) : (
          <EmptyNote
            icon={SearchX}
            title={t("pve.srv.missing")}
            body={t("pve.srv.missingBody", { name: connection })}
            className="max-w-none"
            action={
              <Button asChild variant="primary">
                <Link href="/proxmox">
                  <ArrowLeft size={16} aria-hidden="true" />
                  {t("pve.back")}
                </Link>
              </Button>
            }
          />
        )}
      </RegionState>

      {testing && server ? (
        <ConnectionTestDialog
          name={server.name}
          onClose={(changed) => {
            setTesting(false);
            if (changed) reload();
          }}
        />
      ) : null}
      {removing && server ? (
        <ConnectionRemoveDialog
          name={server.name}
          onClose={(changed) => {
            setRemoving(false);
            if (changed) navigate("/proxmox");
          }}
        />
      ) : null}
      {creating && server ? (
        <GuestCreateForm
          kind={creating}
          servers={[server]}
          onClose={(changed) => {
            setCreating(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {ask ? (
        <GuestActionDialog
          {...ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
    </>
  );
}
