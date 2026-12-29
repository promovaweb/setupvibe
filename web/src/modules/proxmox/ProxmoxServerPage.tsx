/**
 * One Proxmox server and each of its sections (`/proxmox/:connection` and
 * `/proxmox/:connection/:section`, spec 0111, Lote U3).
 *
 * Since spec 0121 the sections come in five groups (Máquinas, Armazenamento,
 * Backups, Rede, Avançado): each group is a link to the first section it has,
 * and a row of links (a `<select>` on phones) opens the others. Every
 * address of today keeps working, without a query string. The facts of the
 * server (use, address, version, last test, certificate) sit above the
 * groups. The key `u` reads again.
 */
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, FilterX, Pencil, Plus, SearchX, TriangleAlert } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { FilterBar } from "../../components/state/FilterBar.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useTabsId } from "../../components/ui/tabs.tsx";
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
import { NetworkSection, type LoadNetwork } from "./NetworkSection.tsx";
import { NodeItem, ProxmoxSkeleton, StorageItem } from "./ProxmoxPage.tsx";
import { simpleServer } from "./simple/adapt.ts";
import { ServerStateBadge } from "./simple/Badges.tsx";
import { simpleText } from "./simple/messages.ts";
import { GROUP_SECTIONS, SERVER_GROUPS, groupOf } from "./simple/model.ts";
import { ServerMenu, type ServerAction } from "./simple/ServerCard.tsx";
import { GroupTabs, ServerFacts } from "./simple/ServerPage.tsx";
import { SnippetSection, type LoadSnippets } from "./SnippetSection.tsx";
import { StorageSection, type LoadStorages } from "./StorageSection.tsx";
import { failureKey, guestRows, guestStateKey, nodeHref, type CreateKind } from "./model.ts";
import { SERVER_SECTIONS, connectionEditHref, serverHref, type ServerSection } from "./routes.ts";

const STATES = ["running", "stopped", "paused", "suspended", "unknown"] as const;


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
  const { t, language } = useI18n();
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
  const simple = useMemo(() => (server ? simpleServer(server) : undefined), [server]);
  const group = groupOf(section);
  const groupLabel = simpleText(language, `g.${group}`);
  const onServerAction = (action: ServerAction) => {
    if (!server) return;
    if (action === "edit") navigate(connectionEditHref(server.name));
    else if (action === "test") setTesting(true);
    else if (action === "remove") setRemoving(true);
    else if (action === "retry") reload();
    else if (action === "shell") {
      const node = server.nodes.find((entry) => entry.status === "online") ?? server.nodes[0];
      if (node) navigate(nodeHref(server.name, node.name));
    } else if (action === "tls") api.editProxmoxConnection(server.name, { insecure: false }).then(reload, () => navigate(connectionEditHref(server.name)));
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "u") reload();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });


  const guests = useMemo(() => (server ? guestRows([server]) : []), [server]);
  const nodes = server?.nodes ?? [];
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
        {nodes.length > 1 ? (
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
              {(simple?.canCreate === false ? [] : (["vm", "ct"] as const)).map((kind) => (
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
        meta={simple ? <ServerStateBadge state={simple.state} /> : undefined}
        actions={
          <>
            <Button asChild>
              <Link href="/proxmox">
                <ArrowLeft size={16} aria-hidden="true" />
                <ActionText>{t("pve.back")}</ActionText>
              </Link>
            </Button>
            {server && simple ? (
              <>
                {server.mode === "api" ? (
                  <Button asChild>
                    <Link href={connectionEditHref(server.name)} aria-label={t("pve.ed.of", { name: server.name })}>
                      <Pencil size={16} aria-hidden="true" />
                      <ActionText>{t("pve.ed.short")}</ActionText>
                    </Link>
                  </Button>
                ) : null}
                <ServerMenu labelled server={simple} onAction={onServerAction} />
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
        {server && simple ? (
          <div className="flex min-w-0 flex-col gap-gutter">
            <ServerFacts server={simple} onAction={onServerAction} />
            {/* On a phone one select holds every section, grouped, so nothing scrolls sideways. */}
            {phone ? (
              <Field label={t("pve.sec.pick")} reserve={false}>
                {(tie) => (
                  <Select {...tie} value={section} onChange={(event) => navigate(serverHref(connection, event.target.value as ServerSection))}>
                    {SERVER_GROUPS.map((id) => (
                      <optgroup key={id} label={simpleText(language, `g.${id}`)}>
                        {GROUP_SECTIONS[id].map((entry) => (
                          <option key={entry} value={entry}>
                            {t(`pve.sec.${entry}`)}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </Select>
                )}
              </Field>
            ) : (
              <GroupTabs base={tabsId} server={connection} group={group} />
            )}
            <div {...(phone ? {} : { role: "tabpanel", id: `${tabsId}-panel`, "aria-labelledby": `${tabsId}-tab-${group}` })} className="flex min-w-0 flex-col gap-gutter">
              {GROUP_SECTIONS[group].length > 1 && !phone ? (
                (
                  <nav aria-label={t("pve.sec.group", { group: groupLabel, name: connection })} className="flex flex-wrap gap-2">
                    {GROUP_SECTIONS[group].map((id) => (
                      <Link
                        key={id}
                        href={serverHref(connection, id)}
                        aria-current={id === section ? "page" : undefined}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-rule px-3 text-sm text-ink-2 no-underline transition-colors duration-(--dur-micro) hover:bg-well hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-[current=page]:border-ink aria-[current=page]:bg-well aria-[current=page]:font-medium aria-[current=page]:text-ink"
                      >
                        {t(`pve.sec.${id}`)}
                      </Link>
                    ))}
                  </nav>
                )
              ) : null}
              {sectionContent}
            </div>
          </div>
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
