/**
 * Operational cards of the Home (Painel) sections (spec 0057).
 *
 * Every card reads only data already delivered by existing API routes (zero
 * invented figures), uses tabular JetBrains Mono (`num`) for numbers, versions
 * and addresses, renders all four states (loading, empty, error, full) through
 * `HomeCard`, and navigates straight to its module.
 */
import type { CSSProperties, ReactNode } from "react";
import { Meter, StateBadge, toneOf } from "../../components/ui/misc.tsx";
import { Distribution } from "../../components/viz/Distribution.tsx";
import { cn } from "../../lib/cn.ts";
import { bytes, percent } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon, type ConceptId } from "../../lib/icons.ts";
import type {
  CardState,
  DisksData,
  DockerContainer,
  DoctorData,
  InventoryData,
  LogsData,
  MachineData,
  ModuleCard,
  ProxmoxData,
  QemuData,
  SettingsView,
  SystemInfo,
  TailscaleData,
  UsersData,
} from "../../lib/types.ts";
import { useFindingText } from "../../modules/doctor/findingText.ts";
import { passes } from "../../modules/inventory/model.ts";
import { HomeCard } from "./HomeCard.tsx";
import type { HomeCardSize } from "./homeSections.ts";
import type { Resource } from "./useResource.ts";

const HardDrive = conceptIcon("disk");
const Cpu = conceptIcon("machine");
const Package = conceptIcon("inventory");
const ArrowUpCircle = conceptIcon("outdated");
const Stethoscope = conceptIcon("doctor");
const ScrollText = conceptIcon("logs");
const Container = conceptIcon("docker");
const MonitorCog = conceptIcon("qemu");
const Proxmox = conceptIcon("proxmox");
const Network = conceptIcon("tailscale");
const Users = conceptIcon("users");
const Settings = conceptIcon("settings");
const Info = conceptIcon("about");

/** Compact metric label with a semantic icon (`aria-hidden="true"`). */
function MetricLabel({ concept, children }: { concept: ConceptId; children: ReactNode }) {
  const Icon = conceptIcon(concept);
  return (
    <dt className="inline-flex items-center gap-1 text-xs text-ink-2">
      <Icon size={12} aria-hidden="true" className="shrink-0 text-muted" />
      <span>{children}</span>
    </dt>
  );
}

const TONE_TEXT: Record<CardState, string> = {
  ok: "text-ok",
  warn: "text-warn",
  error: "text-error",
  off: "text-ink-2",
};

const MAX_LIST = 4;

/** Formats a log run filename like `2026-12-25T10-00-00-000Z-install.log` into `{ action, date }`. */
function parseRun(name: string): { action: string; date: string } {
  const match = name.match(/^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-\d{2}(?:-\d+)?Z-(.+?)\.log$/);
  if (!match) return { action: name.replace(/\.log$/, ""), date: "" };
  return { action: match[4]!, date: `${match[1]} ${match[2]}:${match[3]}` };
}

/* ───────────────────── Section 1: Máquina e recursos ───────────────────── */

export function DiskMountsCard({
  disks,
  size = "1",
  style,
}: {
  disks: Resource<DisksData>;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t, language } = useI18n();
  const list = disks.data?.disks ?? [];
  const highest = list.reduce((max, item) => Math.max(max, item.percent), 0);
  const state: CardState | undefined = list.length ? (highest >= 90 ? "error" : highest >= 75 ? "warn" : "ok") : undefined;

  return (
    <HomeCard
      id="disks"
      size={size}
      href="/machine/storage"
      icon={HardDrive}
      title={t("dash.card.disks")}
      state={state}
      stateLabel={state ? t(`state.${state}`) : undefined}
      loading={disks.loading && !disks.data}
      error={disks.failed && !disks.data ? t("dash.card.disksError") : undefined}
      retryLabel={t("app.retry")}
      onRetry={disks.reload}
      empty={!disks.loading && !disks.failed && list.length === 0 ? t("dash.card.disksEmpty") : undefined}
      style={style}
    >
      <ul className="flex flex-col gap-2">
        {list.slice(0, MAX_LIST).map((disk) => (
          <li key={disk.mount} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 text-sm">
              <span className="num min-w-0 truncate font-medium text-ink" title={disk.mount}>
                {disk.mount}
              </span>
              <span className="num shrink-0 text-xs text-ink-2">
                {bytes(disk.used, language)} / {bytes(disk.size, language)}
              </span>
              <span className={cn("num ml-auto shrink-0 font-semibold", disk.percent >= 90 ? "text-error" : disk.percent >= 75 ? "text-warn" : "text-ink")}>
                {percent(disk.percent)}
              </span>
            </div>
            <Meter value={disk.percent} label={disk.mount} tone={toneOf(disk.percent)} />
          </li>
        ))}
        {list.length > MAX_LIST ? (
          <li className="text-xs text-ink-2">{t("dash.bentoMore", { n: list.length - MAX_LIST })}</li>
        ) : null}
      </ul>
    </HomeCard>
  );
}

export function MachineSummaryCard({
  card,
  machine,
  system,
  shortcut,
  size = "1",
  style,
}: {
  card?: ModuleCard;
  machine?: MachineData;
  system?: SystemInfo;
  shortcut?: string;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t, language } = useI18n();
  const facts = card?.summary ?? [];
  const baseFacts: Array<{ label: string; value: string; tone?: CardState }> =
    facts.length > 0
      ? facts.map((f) => ({ label: t(f.label), value: f.value_key ? t(f.value_key, { n: f.value }) : f.value, tone: f.tone }))
      : system
        ? [
            { label: t("mc.host"), value: system.hostname },
            { label: t("about.system"), value: [system.os, system.os_version, system.arch].filter(Boolean).join(" ") || system.edition },
          ]
        : [];
  const info = machine?.info;
  const extraFacts: Array<{ label: string; value: string; tone?: CardState }> = [];
  const kernel = info?.kernel ?? system?.kernel;
  if (kernel) extraFacts.push({ label: t("dash.card.machineKernel"), value: kernel });
  if (info?.cpuModel) {
    const cpuLabel = info.cores ? `${info.cpuModel} · ${t("dash.card.machineCores", { n: info.cores })}` : info.cpuModel;
    extraFacts.push({ label: t("dash.card.machineCpu"), value: cpuLabel });
  }
  if (info?.memTotal) extraFacts.push({ label: t("dash.card.machineMem"), value: bytes(info.memTotal, language) });
  const allFacts = [...baseFacts, ...extraFacts];

  return (
    <HomeCard
      id="machine"
      size={size}
      href="/machine"
      icon={Cpu}
      title={t("tab.machine")}
      shortcut={shortcut}
      state={card?.state ?? "ok"}
      stateLabel={t(`state.${card?.state ?? "ok"}`)}
      empty={allFacts.length === 0 ? t("sub.machine") : undefined}
      style={style}
    >
      <dl className={cn("grid gap-x-6 gap-y-2", size === "2" ? "grid-cols-2 2xl:grid-cols-3" : "grid-cols-2")}>
        {allFacts.map((fact) => (
          <div key={fact.label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-ink-2">{fact.label}</dt>
            <dd
              title={fact.value}
              className={cn("num truncate text-sm font-semibold text-ink", fact.tone && TONE_TEXT[fact.tone])}
            >
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
    </HomeCard>
  );
}

/* ───────────────────── Section 2: Ferramentas e itens instalados ───────────────────── */

export function InventorySummaryCard({
  card,
  inventory,
  shortcut,
  size = "1",
  style,
}: {
  card?: ModuleCard;
  inventory: Resource<InventoryData>;
  shortcut?: string;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const totals = (inventory.data?.categories ?? []).reduce(
    (acc, cat) => ({
      installed: acc.installed + cat.counts.installed,
      outdated: acc.outdated + cat.counts.outdated,
      failed: acc.failed + cat.counts.failed,
      available: acc.available + cat.counts.available,
    }),
    { installed: 0, outdated: 0, failed: 0, available: 0 },
  );
  const hasInventory = Boolean(inventory.data);
  const state: CardState = hasInventory
    ? totals.failed > 0
      ? "error"
      : totals.outdated > 0
        ? "warn"
        : "ok"
    : (card?.state ?? "ok");
  const facts = hasInventory
    ? [
        { label: "summary.installed", value: String(totals.installed), tone: undefined },
        { label: "summary.outdated", value: String(totals.outdated), tone: totals.outdated > 0 ? ("warn" as const) : undefined },
        { label: "status.failed", value: String(totals.failed), tone: totals.failed > 0 ? ("error" as const) : undefined },
      ]
    : (card?.summary ?? []);

  return (
    <HomeCard
      id="inventory"
      size={size}
      href="/inventory"
      icon={Package}
      title={t("tab.inventory")}
      shortcut={shortcut}
      state={state}
      stateLabel={t(`state.${state}`)}
      loading={inventory.loading && !inventory.data && !card}
      error={inventory.failed && !inventory.data && !card ? t("dash.card.inventoryError") : undefined}
      retryLabel={t("app.retry")}
      onRetry={inventory.reload}
      style={style}
    >
      {facts.length ? (
        <dl className="flex flex-wrap gap-x-6 gap-y-2">
          {facts.map((fact) => (
            <div key={fact.label} className="flex flex-col">
              <dd className={cn("num text-figure leading-tight font-semibold", fact.tone && TONE_TEXT[fact.tone])}>
                {"value_key" in fact && fact.value_key ? t(fact.value_key, { n: fact.value }) : fact.value}
              </dd>
              <dt className="text-xs text-ink-2">{t(fact.label)}</dt>
            </div>
          ))}
        </dl>
      ) : null}
      {hasInventory ? (
        <Distribution
          label={t("tab.inventory")}
          parts={[
            { key: "installed", label: t("summary.installed"), value: totals.installed, tone: "ok" },
            { key: "outdated", label: t("summary.outdated"), value: totals.outdated, tone: "warn" },
            { key: "failed", label: t("status.failed"), value: totals.failed, tone: "error" },
            { key: "available", label: t("summary.available"), value: totals.available, tone: "off" },
          ]}
        />
      ) : null}
    </HomeCard>
  );
}

export function PendingUpdatesCard({
  inventory,
  size = "2",
  style,
}: {
  inventory: Resource<InventoryData>;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const allItems = (inventory.data?.categories ?? []).flatMap((cat) =>
    cat.items.map((item) => ({ ...item, categoryTitle: cat.title })),
  );
  const items = allItems.filter((item) => passes(item, "problems"));
  const installed = allItems.filter((item) => item.status === "installed");
  const showInstalled = size === "2" && installed.length > 0;
  const state: CardState | undefined = inventory.data
    ? items.some((i) => i.status === "failed")
      ? "error"
      : items.length > 0
        ? "warn"
        : "ok"
    : undefined;

  return (
    <HomeCard
      id="pending-updates"
      size={size}
      href="/inventory"
      icon={ArrowUpCircle}
      title={t("dash.card.pendingUpdates")}
      state={state}
      stateLabel={state ? (items.length ? t("dash.card.pendingCount", { n: items.length }) : t("state.ok")) : undefined}
      loading={inventory.loading && !inventory.data}
      error={inventory.failed && !inventory.data ? t("dash.card.inventoryError") : undefined}
      retryLabel={t("app.retry")}
      onRetry={inventory.reload}
      empty={!inventory.loading && !inventory.failed && items.length === 0 ? t("dash.card.pendingNone") : undefined}
      style={style}
    >
      <div className={cn("grid grid-cols-1 gap-4", showInstalled && "2xl:grid-cols-2")}>
        <ul className="flex flex-col gap-2 text-sm">
          {items.slice(0, MAX_LIST).map((item) => (
            <li key={item.id} className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="min-w-0 truncate font-medium text-ink">{item.name}</span>
              <span className="num shrink-0 text-xs text-ink-2">
                {item.installed ? `${item.installed} → ${item.version}` : item.version}
              </span>
              <StateBadge state={item.status === "failed" ? "error" : "warn"}>{t(`status.${item.status}`)}</StateBadge>
              {item.method ? <span className="text-xs text-muted">{item.method}</span> : null}
            </li>
          ))}
          {items.length > MAX_LIST ? (
            <li className="text-xs text-ink-2">{t("dash.bentoMore", { n: items.length - MAX_LIST })}</li>
          ) : null}
        </ul>
        {showInstalled ? (
          <div className="hidden min-w-0 flex-col gap-1.5 border-l border-rule pl-4 2xl:flex">
            <span className="text-xs font-medium text-ink-2">{t("dash.card.pendingInstalled")}</span>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {installed.slice(0, MAX_LIST).map((item) => (
                <span key={item.id} className="inline-flex items-baseline gap-1.5">
                  <span className="font-medium text-ink">{item.name}</span>
                  <span className="num text-xs text-ink-2">{item.installed ?? item.version}</span>
                </span>
              ))}
              {installed.length > MAX_LIST ? (
                <span className="text-xs text-ink-2">{t("dash.bentoMore", { n: installed.length - MAX_LIST })}</span>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </HomeCard>
  );
}

/* ───────────────────── Section 3: Saúde e manutenção ───────────────────── */

export function DoctorFindingsCard({
  card,
  doctor,
  shortcut,
  size = "2",
  style,
}: {
  card?: ModuleCard;
  doctor: Resource<DoctorData>;
  shortcut?: string;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const finding = useFindingText();
  const findings = doctor.data?.findings ?? [];
  const issues = [...findings.filter((f) => f.level === "fail"), ...findings.filter((f) => f.level === "warn")];
  const failCount = findings.filter((f) => f.level === "fail").length;
  const warnCount = findings.filter((f) => f.level === "warn").length;
  const okCount = findings.filter((f) => f.level === "ok").length;
  const state: CardState | undefined = doctor.data ? (failCount ? "error" : warnCount ? "warn" : "ok") : card?.state;

  return (
    <HomeCard
      id="doctor"
      size={size}
      href="/doctor"
      icon={Stethoscope}
      title={t("dash.card.doctorTitle")}
      shortcut={shortcut}
      state={state}
      stateLabel={state ? t(`state.${state}`) : undefined}
      loading={doctor.loading && !doctor.data}
      error={doctor.failed && !doctor.data ? t("dash.card.doctorError") : undefined}
      retryLabel={t("app.retry")}
      onRetry={doctor.reload}
      empty={!doctor.loading && !doctor.failed && issues.length === 0 ? t("dash.card.doctorOk") : undefined}
      style={style}
    >
      <dl className="flex flex-wrap gap-x-6 gap-y-1">
        <div className="flex items-baseline gap-1.5">
          <dd className={cn("num text-figure leading-none font-semibold", failCount > 0 ? "text-error" : "text-ink")}>{failCount}</dd>
          <MetricLabel concept="error">{t("doctor.problems")}</MetricLabel>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dd className={cn("num text-figure leading-none font-semibold", warnCount > 0 ? "text-warn" : "text-ink")}>{warnCount}</dd>
          <MetricLabel concept="warn">{t("doctor.warnings")}</MetricLabel>
        </div>
        {okCount > 0 ? (
          <div className="flex items-baseline gap-1.5">
            <dd className="num text-figure leading-none font-semibold text-ok">{okCount}</dd>
            <MetricLabel concept="ok">{t("state.ok")}</MetricLabel>
          </div>
        ) : null}
      </dl>
      <ul className="flex flex-col gap-1.5 border-t border-rule pt-2 text-sm">
        {issues.slice(0, MAX_LIST).map((entry) => (
          <li key={entry.id} className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <StateBadge state={entry.level === "fail" ? "error" : "warn"}>
              {t(`state.${entry.level === "fail" ? "error" : "warn"}`)}
            </StateBadge>
            <span className="min-w-0 truncate text-ink">{finding(entry, "text")}</span>
            {entry.fix ? (
              <code className="num hidden shrink-0 rounded-sm bg-well px-1.5 py-0.5 text-xs text-ink-2 2xl:inline">
                {entry.fix}
              </code>
            ) : null}
          </li>
        ))}
        {issues.length > MAX_LIST ? (
          <li className="text-xs text-ink-2">{t("dash.bentoMore", { n: issues.length - MAX_LIST })}</li>
        ) : null}
      </ul>
    </HomeCard>
  );
}

export function RecentRunsCard({
  card,
  logs,
  shortcut,
  size = "1",
  style,
}: {
  card?: ModuleCard;
  logs: Resource<LogsData>;
  shortcut?: string;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const runs = logs.data?.runs ?? [];
  const failed = logs.data?.failed ?? 0;
  const okCount = (logs.data?.events ?? []).filter((e) => e.status === "ok").length;
  const state: CardState | undefined = logs.data ? (runs.length === 0 ? "off" : failed > 0 ? "error" : "ok") : card?.state;

  return (
    <HomeCard
      id="logs"
      size={size}
      href="/logs"
      icon={ScrollText}
      title={t("dash.card.runsTitle")}
      shortcut={shortcut}
      state={state}
      stateLabel={state ? t(`state.${state}`) : undefined}
      loading={logs.loading && !logs.data}
      error={logs.failed && !logs.data ? t("dash.card.runsError") : undefined}
      retryLabel={t("app.retry")}
      onRetry={logs.reload}
      empty={!logs.loading && !logs.failed && runs.length === 0 ? t("dash.card.runsEmpty") : undefined}
      style={style}
    >
      <dl className="flex flex-wrap gap-x-6 gap-y-1">
        <div className="flex items-baseline gap-1.5">
          <dd className="num text-figure leading-none font-semibold text-ink">{runs.length}</dd>
          <MetricLabel concept="runs">{t("logs.runs")}</MetricLabel>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dd className={cn("num text-figure leading-none font-semibold", failed > 0 ? "text-error" : "text-ok")}>
            {failed > 0 ? failed : okCount}
          </dd>
          <MetricLabel concept={failed > 0 ? "error" : "ok"}>{failed > 0 ? t("status.failed") : t("dash.card.runsLatest")}</MetricLabel>
        </div>
      </dl>
      <ul className="flex flex-col gap-1.5 border-t border-rule pt-2 text-sm">
        {runs.slice(0, MAX_LIST).map((run, index) => {
          const parsed = parseRun(run);
          return (
            <li key={run} className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="min-w-0 truncate font-medium text-ink">{parsed.action}</span>
              {parsed.date ? <span className="num shrink-0 text-xs text-ink-2">{parsed.date}</span> : null}
              {index === 0 ? (
                <StateBadge state={failed > 0 ? "error" : "ok"}>
                  {failed > 0 ? t("dash.card.runsFail", { n: failed }) : t("dash.card.runsOk", { n: okCount })}
                </StateBadge>
              ) : null}
            </li>
          );
        })}
      </ul>
    </HomeCard>
  );
}

/* ───────────────────── Section 4: Contêineres e virtualização ───────────────────── */

export function DockerStateCard({
  enabled,
  containers,
  shortcut,
  size = "1",
  style,
}: {
  enabled: boolean;
  containers: Resource<DockerContainer[]>;
  shortcut?: string;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  if (!enabled) {
    return (
      <HomeCard
        id="docker"
        size={size}
        href="/settings"
        icon={Container}
        title={t("dash.card.dockerTitle")}
        shortcut={shortcut}
        state="off"
        stateLabel={t("nav.disabled")}
        empty={t("module.dockerOffHint")}
        style={style}
      />
    );
  }
  const list = containers.data ?? [];
  const running = list.filter((c) => c.state === "running").length;
  const stopped = list.filter((c) => c.state === "exited" || c.state === "dead" || c.state === "created").length;
  const other = Math.max(0, list.length - running - stopped);
  const state: CardState | undefined = containers.data ? (list.length === 0 ? "off" : stopped > 0 ? "warn" : "ok") : undefined;
  const ordered = [...list.filter((c) => c.state !== "running"), ...list.filter((c) => c.state === "running")];

  return (
    <HomeCard
      id="docker"
      size={size}
      href="/docker"
      icon={Container}
      title={t("dash.card.dockerTitle")}
      shortcut={shortcut}
      state={state}
      stateLabel={state ? t(`state.${state}`) : undefined}
      loading={containers.loading && !containers.data}
      error={containers.failed && !containers.data ? t("dash.card.dockerError") : undefined}
      retryLabel={t("app.retry")}
      onRetry={containers.reload}
      empty={!containers.loading && !containers.failed && list.length === 0 ? t("dash.card.dockerEmpty") : undefined}
      style={style}
    >
      <div className={cn("grid grid-cols-1 gap-3", (size === "2" || size === "3") && "sm:grid-cols-2")}>
        <div className="flex flex-col gap-2.5">
          <dl className="flex flex-wrap gap-x-6 gap-y-1">
            <div className="flex items-baseline gap-1.5">
              <dd className="num text-figure leading-none font-semibold text-ok">{running}</dd>
              <MetricLabel concept="ok">{t("dash.card.dockerRunning")}</MetricLabel>
            </div>
            <div className="flex items-baseline gap-1.5">
              <dd className={cn("num text-figure leading-none font-semibold", stopped > 0 ? "text-warn" : "text-ink")}>{stopped}</dd>
              <MetricLabel concept="vmStopped">{t("dash.card.dockerStopped")}</MetricLabel>
            </div>
            {other > 0 ? (
              <div className="flex items-baseline gap-1.5">
                <dd className="num text-figure leading-none font-semibold text-ink-2">{other}</dd>
                <MetricLabel concept="other">{t("dash.card.dockerOther")}</MetricLabel>
              </div>
            ) : null}
          </dl>
          <Distribution
            label={t("dash.card.dockerTitle")}
            legend={false}
            parts={[
              { key: "running", label: t("dash.card.dockerRunning"), value: running, tone: "ok" },
              { key: "stopped", label: t("dash.card.dockerStopped"), value: stopped, tone: "warn" },
              ...(other > 0 ? [{ key: "other", label: t("dash.card.dockerOther"), value: other, tone: "off" as const }] : []),
            ]}
          />
        </div>
        <ul className="flex flex-col gap-1.5 text-sm">
          {ordered.slice(0, MAX_LIST).map((container) => (
            <li key={container.id} className="flex min-w-0 items-center gap-2.5">
              <span className="num min-w-0 truncate font-medium text-ink">{container.name}</span>
              <StateBadge state={container.state === "running" ? "ok" : "off"}>{container.state}</StateBadge>
            </li>
          ))}
          {ordered.length > MAX_LIST ? (
            <li className="text-xs text-ink-2">{t("dash.bentoMore", { n: ordered.length - MAX_LIST })}</li>
          ) : null}
        </ul>
      </div>
    </HomeCard>
  );
}

export function VirtualCard({
  qemu,
  shortcut,
  size = "1",
  style,
}: {
  qemu: Resource<QemuData>;
  shortcut?: string;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const items = qemu.data?.vms.ok ? qemu.data.vms.data.items : [];
  const running = items.filter((vm) => vm.state === "running").length;
  const state: CardState | undefined = qemu.data ? (items.length === 0 ? "off" : running > 0 ? "ok" : "warn") : undefined;

  return (
    <HomeCard
      id="qemu"
      size={size}
      href="/qemu"
      icon={MonitorCog}
      title={t("dash.card.virtualTitle")}
      shortcut={shortcut}
      state={state}
      stateLabel={state ? t(`state.${state}`) : undefined}
      loading={qemu.loading && !qemu.data}
      error={qemu.failed && !qemu.data ? t("dash.card.virtualError") : undefined}
      retryLabel={t("app.retry")}
      onRetry={qemu.reload}
      empty={!qemu.loading && !qemu.failed && items.length === 0 ? t("dash.card.virtualEmpty") : undefined}
      style={style}
    >
      <dl className="flex flex-wrap gap-x-6 gap-y-1">
        <div className="flex items-baseline gap-1.5">
          <dd className="num text-figure leading-none font-semibold text-ok">{running}</dd>
          <MetricLabel concept="vm">{t("dash.card.dockerRunning")}</MetricLabel>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dd className="num text-figure leading-none font-semibold text-ink">{items.length}</dd>
          <MetricLabel concept="qemu">{t("dash.card.virtualTitle")}</MetricLabel>
        </div>
      </dl>
      <ul className="flex flex-col gap-1.5 border-t border-rule pt-2 text-sm">
        {items.slice(0, MAX_LIST).map((vm) => (
          <li key={vm.name} className="flex min-w-0 items-center gap-2.5">
            <span className="num min-w-0 truncate font-medium text-ink">{vm.name}</span>
            <StateBadge state={vm.state === "running" ? "ok" : "off"}>{vm.state}</StateBadge>
          </li>
        ))}
      </ul>
    </HomeCard>
  );
}

/** The Proxmox servers and how many of their VMs and containers run (spec 0090). */
export function ProxmoxCard({
  proxmox,
  shortcut,
  size = "1",
  style,
}: {
  proxmox: Resource<ProxmoxData>;
  shortcut?: string;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const connections = proxmox.data?.connections ?? [];
  const guests = connections.flatMap((connection) => connection.guests);
  const running = guests.filter((guest) => guest.status === "running").length;
  const failing = connections.filter((connection) => connection.error).length;
  const state: CardState | undefined = proxmox.data ? (connections.length === 0 ? "off" : failing > 0 ? "error" : "ok") : undefined;

  return (
    <HomeCard
      id="proxmox"
      size={size}
      href="/proxmox"
      icon={Proxmox}
      title={t("tab.proxmox")}
      shortcut={shortcut}
      state={state}
      stateLabel={state ? t(`state.${state}`) : undefined}
      loading={proxmox.loading && !proxmox.data}
      error={proxmox.failed && !proxmox.data ? t("dash.card.proxmoxError") : undefined}
      retryLabel={t("app.retry")}
      onRetry={proxmox.reload}
      empty={proxmox.data && connections.length === 0 ? t("dash.card.proxmoxEmpty") : undefined}
      style={style}
    >
      <dl className="flex flex-wrap gap-x-6 gap-y-1">
        <div className="flex items-baseline gap-1.5">
          <dd className={cn("num text-figure leading-none font-semibold", running > 0 ? "text-ok" : "text-ink")}>
            {running}/{guests.length}
          </dd>
          <MetricLabel concept="vm">{t("dash.card.proxmoxRunning")}</MetricLabel>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dd className={cn("num text-figure leading-none font-semibold", failing > 0 ? "text-error" : "text-ink")}>
            {connections.length - failing}/{connections.length}
          </dd>
          <MetricLabel concept="proxmox">{t("dash.card.proxmoxServers")}</MetricLabel>
        </div>
      </dl>
      <ul className={cn("flex flex-col gap-1.5 border-t border-rule pt-2 text-sm", size === "3" && "sm:flex-row sm:flex-wrap sm:gap-x-6")}>
        {connections.slice(0, MAX_LIST).map((connection) => (
          <li key={connection.name} className="flex min-w-0 items-center gap-2.5">
            <span className="min-w-0 truncate font-medium text-ink">{connection.name}</span>
            <StateBadge state={connection.error ? "error" : "ok"}>{t(connection.error ? "pve.c.failed" : "pve.c.connected")}</StateBadge>
          </li>
        ))}
        {connections.length > MAX_LIST ? <li className="text-xs text-ink-2">{t("dash.bentoMore", { n: connections.length - MAX_LIST })}</li> : null}
      </ul>
    </HomeCard>
  );
}

/* ───────────────────── Section 5: Rede e acesso ───────────────────── */

export function TailscalePeersCard({
  tailscale,
  shortcut,
  size = "2",
  style,
}: {
  tailscale: Resource<TailscaleData>;
  shortcut?: string;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const data = tailscale.data;
  const peers = data?.peers ?? [];
  const onlinePeers = peers.filter((peer) => peer.online);
  const running = data?.installed && data.state === "Running";
  const state: CardState | undefined = data ? (!data.installed ? "off" : running ? "ok" : "warn") : undefined;

  return (
    <HomeCard
      id="tailscale"
      size={size}
      href="/tailscale/peers"
      icon={Network}
      title={t("dash.card.tailscaleTitle")}
      shortcut={shortcut}
      state={state}
      stateLabel={data ? (data.installed ? data.state : t("state.off")) : undefined}
      loading={tailscale.loading && !data}
      error={tailscale.failed && !data ? t("dash.card.tailscaleError") : undefined}
      retryLabel={t("app.retry")}
      onRetry={tailscale.reload}
      empty={!tailscale.loading && !tailscale.failed && data && !data.installed ? t("dash.card.tailscaleEmpty") : undefined}
      style={style}
    >
      {data?.self ? (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm 2xl:grid-cols-4">
          {data.self.ips[0] ? (
            <div className="flex min-w-0 flex-col">
              <dt className="text-xs text-ink-2">IP</dt>
              <dd className="num truncate font-semibold text-ink">{data.self.ips[0]}</dd>
            </div>
          ) : null}
          {data.tailnet?.name ? (
            <div className="flex min-w-0 flex-col">
              <dt className="text-xs text-ink-2">Tailnet</dt>
              <dd className="num truncate font-medium text-ink">{data.tailnet.name}</dd>
            </div>
          ) : null}
          <div className="flex min-w-0 flex-col">
            <dt className="text-xs text-ink-2">{t("view.tailscale.peers")}</dt>
            <dd className="truncate text-sm font-semibold text-ink">
              {t("dash.card.tailscaleOnline", { online: onlinePeers.length, total: peers.length })}
            </dd>
          </div>
          {data.version ? (
            <div className="flex min-w-0 flex-col">
              <dt className="text-xs text-ink-2">{t("ts.version")}</dt>
              <dd className="num truncate font-medium text-ink">{data.version}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      {onlinePeers.length > 0 ? (
        <ul className={cn("grid grid-cols-1 gap-x-6 gap-y-1.5 border-t border-rule pt-2 text-sm", size === "2" && onlinePeers.length > 1 && "sm:grid-cols-2")}>
          {onlinePeers.slice(0, MAX_LIST).map((peer) => (
            <li key={peer.id} className="flex min-w-0 items-center gap-2.5">
              <span className="min-w-0 truncate font-medium text-ink">{peer.name}</span>
              <span className="num shrink-0 text-xs text-ink-2">{peer.ips[0] ?? peer.os}</span>
              {peer.os && peer.ips[0] ? <span className="shrink-0 text-xs text-muted">{peer.os}</span> : null}
            </li>
          ))}
          {onlinePeers.length > MAX_LIST ? (
            <li className="text-xs text-ink-2">{t("dash.bentoMore", { n: onlinePeers.length - MAX_LIST })}</li>
          ) : null}
        </ul>
      ) : data?.installed ? (
        <p data-card-empty="" className="border-t border-rule pt-2 text-sm text-ink-2">
          {t("dash.card.tailscaleNoPeers")}
        </p>
      ) : null}
    </HomeCard>
  );
}

export function UsersAccessCard({
  card,
  users,
  shortcut,
  size = "1",
  style,
}: {
  card?: ModuleCard;
  users: Resource<UsersData>;
  shortcut?: string;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const data = users.data;
  const pendingItems = (data?.checklist ?? []).filter((entry) => !entry.ok);
  const pending = data?.pending ?? pendingItems.length;
  const state: CardState | undefined = data ? (pending > 0 ? "warn" : "ok") : card?.state;
  const checklistText = (label: string) => {
    const translated = t(`checklist.${label}`);
    return translated === `checklist.${label}` ? label : translated;
  };

  return (
    <HomeCard
      id="users"
      size={size}
      href="/users"
      icon={Users}
      title={t("dash.card.usersTitle")}
      shortcut={shortcut}
      state={state}
      stateLabel={state ? t(`state.${state}`) : undefined}
      loading={users.loading && !data}
      error={users.failed && !data ? t("dash.card.usersError") : undefined}
      retryLabel={t("app.retry")}
      onRetry={users.reload}
      style={style}
    >
      {data ? (
        <>
          <dl className="flex flex-wrap gap-x-6 gap-y-1">
            <div className="flex items-baseline gap-1.5">
              <dd className="num text-figure leading-none font-semibold text-ink">{data.accounts.length}</dd>
              <MetricLabel concept="accounts">{t("dash.card.usersAccounts")}</MetricLabel>
            </div>
            <div className="flex items-baseline gap-1.5">
              <dd className={cn("num text-figure leading-none font-semibold", pending > 0 ? "text-warn" : "text-ok")}>{pending}</dd>
              <MetricLabel concept="checklist">{t("dash.card.pendingCount", { n: pending }).replace(/^\d+\s*/, "")}</MetricLabel>
            </div>
          </dl>
          {pendingItems.length > 0 ? (
            <ul className="flex flex-col gap-1.5 border-t border-rule pt-2 text-sm">
              {pendingItems.slice(0, MAX_LIST).map((entry) => (
                <li key={entry.label} className="min-w-0 truncate text-ink">
                  {checklistText(entry.label)}
                </li>
              ))}
              {pendingItems.length > MAX_LIST ? (
                <li className="text-xs text-ink-2">{t("dash.bentoMore", { n: pendingItems.length - MAX_LIST })}</li>
              ) : null}
            </ul>
          ) : (
            <p className="border-t border-rule pt-2 text-sm text-ink-2">{t("dash.card.usersAllGood")}</p>
          )}
        </>
      ) : null}
    </HomeCard>
  );
}

/* ───────────────────── Section 6: Serviço e sistema ───────────────────── */

export function ServiceSecurityCard({
  settings,
  system,
  shortcut,
  size = "2",
  style,
}: {
  settings: Resource<SettingsView>;
  system?: SystemInfo;
  shortcut?: string;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const data = settings.data;
  const insecure = data?.connection && !data.connection.secure;
  const state: CardState | undefined = data ? (insecure ? "warn" : "ok") : undefined;

  const hasExtra = Boolean(data?.palette || system?.binary?.runtime);
  const serviceCols = size === "2" ? (hasExtra ? "2xl:grid-cols-6" : "2xl:grid-cols-5") : "";

  return (
    <HomeCard
      id="service"
      size={size}
      href="/settings"
      icon={Settings}
      title={t("dash.card.serviceTitle")}
      shortcut={shortcut}
      state={state}
      stateLabel={state ? t(`state.${state}`) : undefined}
      loading={settings.loading && !data}
      error={settings.failed && !data ? t("dash.card.serviceError") : undefined}
      retryLabel={t("app.retry")}
      onRetry={settings.reload}
      style={style}
    >
      {data ? (
        <dl className={cn("grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3", serviceCols)}>
          <div className="flex min-w-0 flex-col gap-0.5">
            <MetricLabel concept="apiAccess">{t("dash.card.serviceApi")}</MetricLabel>
            <dd className={cn("text-sm font-semibold", data.apiEnabled ? "text-ok" : "text-ink-2")}>
              {t(data.apiEnabled ? "settings.on" : "settings.off")}
            </dd>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <MetricLabel concept="docker">{t("dash.card.serviceDocker")}</MetricLabel>
            <dd className={cn("text-sm font-semibold", data.dockerEnabled ? "text-ok" : "text-ink-2")}>
              {t(data.dockerEnabled ? "settings.on" : "settings.off")}
            </dd>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <MetricLabel concept="key">{t("dash.card.serviceKey")}</MetricLabel>
            <dd className={cn("truncate text-sm", data.apiKey.exists ? "num font-medium text-ink" : "text-ink-2")}>
              {data.apiKey.exists ? (data.apiKey.prefix ?? t("dash.card.serviceActive")) : t("dash.card.serviceNone")}
            </dd>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <MetricLabel concept="endpoint">{t("dash.card.serviceMcp")}</MetricLabel>
            <dd className={cn("truncate text-sm", data.mcpUrl?.exists ? "num font-medium text-ink" : "text-ink-2")}>
              {data.mcpUrl?.exists ? (data.mcpUrl.prefix ?? t("dash.card.serviceActive")) : t("dash.card.serviceNone")}
            </dd>
          </div>
          {data.connection ? (
            <div className="flex min-w-0 flex-col gap-0.5">
              <MetricLabel concept="security">{t("dash.card.serviceConn")}</MetricLabel>
              <dd className={cn("truncate text-sm font-semibold", data.connection.secure ? "text-ok" : "text-warn")}>
                {t(`dash.card.conn.${data.connection.reason}`)}
              </dd>
            </div>
          ) : null}
          {data.palette ? (
            <div className="flex min-w-0 flex-col gap-0.5">
              <MetricLabel concept="appearance">{t("dash.card.serviceTheme")}</MetricLabel>
              <dd className="num truncate text-sm font-medium text-ink">{data.palette}</dd>
            </div>
          ) : system?.binary?.runtime ? (
            <div className="flex min-w-0 flex-col gap-0.5">
              <MetricLabel concept="binary">{t("dash.card.serviceRuntime")}</MetricLabel>
              <dd className="num truncate text-sm font-medium text-ink">{system.binary.runtime}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </HomeCard>
  );
}

export function AboutSystemCard({
  system,
  shortcut,
  size = "1",
  style,
}: {
  system?: SystemInfo;
  shortcut?: string;
  size?: HomeCardSize;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const update = system?.update;
  const state: CardState = update?.updateAvailable ? "warn" : "ok";

  return (
    <HomeCard
      id="about"
      size={size}
      href="/about"
      icon={Info}
      title={t("dash.card.aboutTitle")}
      shortcut={shortcut}
      state={state}
      stateLabel={t(`state.${state}`)}
      loading={!system}
      style={style}
    >
      {system ? (
        <dl className="flex flex-wrap gap-x-6 gap-y-2">
          <div className="flex flex-col gap-0.5">
            <MetricLabel concept="version">{t("ts.version")}</MetricLabel>
            <dd className="num text-sm font-semibold text-ink">{system.version}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <MetricLabel concept="edition">{t("user.edition")}</MetricLabel>
            <dd className="num text-sm font-semibold text-ink">{system.edition}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <MetricLabel concept="host">{t("about.system")}</MetricLabel>
            <dd className={cn("text-sm font-medium", update?.updateAvailable ? "text-warn" : "text-ink-2")}>
              {update?.updateAvailable && update.latest
                ? t("dash.card.aboutUpdate", { version: update.latest })
                : update?.source === "offline"
                  ? t("dash.card.aboutOffline")
                  : t("dash.card.aboutCurrent")}
            </dd>
          </div>
        </dl>
      ) : null}
    </HomeCard>
  );
}
