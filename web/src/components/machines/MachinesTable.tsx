/**
 * Managed SSH machines table (spec 0118, T058; spec 0122, FR-003, AC-003).
 *
 * `DataGrid flush` inside a `Panel`, on the whole width, with the ID column
 * as the link of the row and the address under the name in the same cell.
 * Each row tells how the machine is: the state with the last reading in
 * relative time (the full date in the title), the system and the time it is
 * up, CPU, memory and disk as three short meters with the number, what is
 * pending as short pills and the next step of the core as a small button,
 * above the link. A value the reading did not bring shows `—` with the
 * reason, never a zero. Below 56rem of panel the rows become cards with the same data.
 */
import { useMemo } from "react";
import { Server } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn, type GridSelection } from "../data/DataGrid.tsx";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { Meter, Panel, PanelHeader, StateBadge, toneOf } from "../ui/misc.tsx";
import { Switch } from "../ui/switch.tsx";
import { cn } from "../../lib/cn.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ManagedMachine } from "../../lib/types.ts";
import { formatUptime, isStale, machineStateBadge, machineUsage, relativeTime, systemShort, type Share } from "../../modules/machines/model.ts";
import { NextStepButton } from "./NextStepButton.tsx";
import "../../modules/machines/messages.ts";

export interface MachinesTableProps {
  machines: ManagedMachine[];
  selected?: ReadonlySet<string>;
  onSelectChange?: (next: Set<string>) => void;
  /** The button of the next step of a row; without it the column shows no action. */
  onStep?: (machine: ManagedMachine) => void;
}

type T = ReturnType<typeof useI18n>["t"];
type Lang = ReturnType<typeof useI18n>["language"];

const addressOf = (m: ManagedMachine) => `${m.user}@${m.address}${m.port !== 22 ? `:${m.port}` : ""}`;

/** Name, address and tags stacked so the ID column stays compact and never clips addresses on cards. */
function Identity({ m, wrap = false }: { m: ManagedMachine; wrap?: boolean }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="num font-mono text-sm font-medium text-ink">{m.name}</span>
      <span className={cn("font-mono text-xs font-normal text-ink-2", wrap ? "wrap-anywhere" : "whitespace-nowrap")}>
        {m.user}@<wbr />
        {addressOf(m).slice(m.user.length + 1)}
      </span>
      {m.tags.length ? <span className="text-xs font-normal text-muted">{m.tags.join(", ")}</span> : null}
    </span>
  );
}

function Reading({ m, t, language }: { m: ManagedMachine; t: T; language: Lang }) {
  if (!m.lastCheckedAt) return <span className="text-xs text-ink-2">{t("mach.state.never")}</span>;
  const old = isStale(m.lastCheckedAt);
  return (
    <span className="flex flex-wrap items-center gap-x-2 text-xs text-ink-2">
      <time dateTime={m.lastCheckedAt} title={t("mach.read.at", { date: dateTime(m.lastCheckedAt, language) })}>
        {relativeTime(m.lastCheckedAt, language)}
      </time>
      {old ? <span className="text-warn">{t("mach.read.old")}</span> : null}
    </span>
  );
}

function SystemLine({ m, t }: { m: ManagedMachine; t: T }) {
  const system = systemShort(m);
  if (!system) return null;
  const up = m.lastState?.uptimeSeconds;
  return (
    <span className="flex flex-wrap items-baseline gap-x-1.5 text-xs text-ink-2">
      <span className="text-ink">{system}</span>
      {up !== null && up !== undefined ? <span>{t("mach.uptime", { t: formatUptime(up) })}</span> : null}
    </span>
  );
}

function State({ m, t, language, withSystem = false }: { m: ManagedMachine; t: T; language: Lang; withSystem?: boolean }) {
  const badge = machineStateBadge(m);
  return (
    <span className="flex flex-col items-start gap-0.5">
      <StatusBadge tone={badge.tone}>{t(badge.key)}</StatusBadge>
      <Reading m={m} t={t} language={language} />
      {withSystem ? <SystemLine m={m} t={t} /> : null}
    </span>
  );
}

/** CPU, memory and disk: label, a short bar and the number; a share without data is a dash with its reason. */
function Usage({ m, t, compact = false }: { m: ManagedMachine; t: T; compact?: boolean }) {
  const use = machineUsage(m);
  if (!use) return <span className="text-ink-2" title={t("mach.use.none")}>—</span>;
  const rows: Array<[string, Share]> = [
    [t("mach.use.cpu"), use.cpu],
    [t("mach.use.mem"), use.mem],
    [t("mach.use.disk"), use.disk],
  ];
  return (
    <span className={cn("grid items-center gap-x-1 gap-y-0.5", compact ? "min-w-28 grid-cols-[auto_minmax(1.5rem,1fr)_auto] @5xl:grid-cols-[auto_minmax(4rem,1fr)_auto]" : "grid-cols-[auto_minmax(3.5rem,1fr)_auto]")}>
      {rows.map(([label, share]) => (
        <span key={label} className="contents">
          <span className="text-xs text-ink-2">{label}</span>
          {share.percent === null ? (
            <span className="col-span-2 text-xs text-ink-2" title={share.reason ?? t("mach.use.none")}>
              —
            </span>
          ) : (
            <>
              <Meter value={share.percent} label={t("mach.use.meter", { what: label, name: m.name })} tone={toneOf(share.percent)} />
              <span className="num w-8 text-right text-xs text-ink">{share.percent}%</span>
            </>
          )}
        </span>
      ))}
    </span>
  );
}

/** Updates, Docker, Swarm and Tailscale as short pills; nothing read yet is a dash. */
function Pending({ m, t }: { m: ManagedMachine; t: T }) {
  const s = m.lastState;
  if (!s || s.status !== "up") return <span className="text-ink-2" title={t("mach.use.none")}>—</span>;
  const pills: Array<{ key: string; tone: "ok" | "warn" | "off"; text: string; title?: string }> = [];
  if (typeof s.updates === "number" && s.updates > 0) pills.push({ key: "updates", tone: "warn", text: t(s.updates === 1 ? "mach.updates.one" : "mach.updates.many", { n: s.updates }) });
  if (s.docker?.installed) pills.push({ key: "docker", tone: "off", text: t("mach.pend.docker"), title: s.docker.version ?? undefined });
  if (s.swarm === "active") pills.push({ key: "swarm", tone: "off", text: t("mach.pend.swarm") });
  if (s.tailscale?.state === "Running") pills.push({ key: "ts", tone: "ok", text: t("mach.pend.tailscale") });
  else if (s.tailscale?.installed) pills.push({ key: "ts", tone: "warn", text: t("mach.pend.tsStopped") });
  if (!pills.length) return <span className="text-xs text-ink-2">{t("mach.pend.none")}</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {pills.map((pill) => (
        <span key={pill.key} title={pill.title}>
          <StateBadge state={pill.tone}>{pill.text}</StateBadge>
        </span>
      ))}
    </span>
  );
}

export function MachinesTable({ machines, selected, onSelectChange, onStep }: MachinesTableProps) {
  const { t, language } = useI18n();

  const selection: GridSelection | undefined =
    selected && onSelectChange
      ? {
          selected,
          onChange: onSelectChange,
          rowLabel: (id) => `${t("mach.title")}: ${id}`,
          allLabel: t("mach.title"),
        }
      : undefined;

  const columns = useMemo<GridColumn<ManagedMachine>[]>(
    () => [
      { id: "id", header: t("mach.col.id"), accessorKey: "name", grow: true, cell: (cell) => <Identity m={cell.row.original} /> },
      { id: "state", header: t("mach.col.stateSystem"), accessorFn: (m) => t(machineStateBadge(m).key), cell: (cell) => <State m={cell.row.original} t={t} language={language} withSystem /> },
      { id: "usage", header: t("mach.col.usage"), accessorFn: (m) => machineUsage(m)?.disk.percent ?? -1, cell: (cell) => <Usage m={cell.row.original} t={t} compact /> },
      { id: "pending", header: t("mach.col.pending"), accessorFn: (m) => m.lastState?.updates ?? -1, cell: (cell) => <Pending m={cell.row.original} t={t} /> },
      {
        id: "next",
        header: t("mach.col.next"),
        accessorFn: (m) => m.nextStep?.id ?? "",
        nowrap: true,
        cell: (cell) => {
          const m = cell.row.original;
          return m.nextStep && onStep ? <NextStepButton name={m.name} step={m.nextStep} onStep={() => onStep(m)} /> : <span className="text-ink-2">—</span>;
        },
      },
    ],
    [t, language, onStep],
  );

  const toggleOne = (name: string, nextChecked: boolean) => {
    if (!selected || !onSelectChange) return;
    const copy = new Set(selected);
    if (nextChecked) copy.add(name);
    else copy.delete(name);
    onSelectChange(copy);
  };

  return (
    <Panel aria-labelledby="sv-mach-list-table" className="@container">
      <PanelHeader id="sv-mach-list-table" title={t("mach.title")} icon={Server} />

      <div className="hidden @4xl:block">
        <DataGrid
          flush
          className="[&_td]:@max-5xl:px-2 [&_th]:@max-5xl:px-2"
          label={t("mach.title")}
          columns={columns}
          rows={machines}
          rowId={(m) => m.name}
          href={(m) => `/machines/${encodeURIComponent(m.name)}`}
          link="id"
          selection={selection}
        />
      </div>

      <ul data-machine-cards="" className="mt-3 flex flex-col divide-y divide-rule border-t border-rule @4xl:hidden">
        {machines.map((m) => {
          const hasReading = Boolean(machineUsage(m) || systemShort(m));
          return (
            <li key={m.name} className="relative flex items-start gap-2.5 p-3 transition-colors duration-(--dur-micro) hover:bg-well">
              {selected && onSelectChange ? (
                <div className="relative z-10 pt-0.5">
                  <Switch size="sm" checked={selected.has(m.name)} onCheckedChange={(checked) => toggleOne(m.name, checked)} aria-label={`${t("mach.title")}: ${m.name}`} />
                </div>
              ) : null}
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/machines/${encodeURIComponent(m.name)}`} className="min-w-0 rounded-sm after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-focus">
                    <Identity m={m} wrap />
                  </Link>
                  <State m={m} t={t} language={language} />
                </div>
                {hasReading ? (
                  <>
                    <SystemLine m={m} t={t} />
                    <Usage m={m} t={t} />
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <Pending m={m} t={t} />
                      {m.nextStep && onStep ? <NextStepButton name={m.name} step={m.nextStep} onStep={() => onStep(m)} /> : null}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="text-xs text-ink-2">{t("mach.use.none")}</span>
                    {m.nextStep && onStep ? <NextStepButton name={m.name} step={m.nextStep} onStep={() => onStep(m)} /> : null}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
