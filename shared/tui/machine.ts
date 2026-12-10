/**
 * Machine module of the TUI, live and historical (specs 0013 and 0059).
 *
 *   Section bar: Visão geral · CPU e load · Memória · Disco · Rede · Contêineres   [24 h | 48 h | 72 h | Semana]
 *
 * In `overview` (default):
 *   ┌ System ───────────┐┌ CPU ──────────────────────────────────┐
 *   │ host, OS, kernel… ││ total, 60 s history, load, each core  │
 *   ├ Memory ───────────┤├ Network ──────────────────────────────┤
 *   │ RAM, swap, history││ ↓ ↑ per interface, per second         │
 *   ├ Disks ────────────┤├ Processes ────────────────────────────┤
 *   │ usage, read/write ││ the ones using the most CPU           │
 *
 * On editions with the service, switching sections (`[` / `]`) or period (`p`)
 * shows the SQLite history for 24 h, 48 h, 72 h or 7 days (`statsHistory`),
 * followed by `│` ("now") and the 48 h forecast (`statsForecast`), plus
 * disk-full ETA on Disk and container history by name on Containers.
 */
import { BoxRenderable, TextRenderable, bg, bold, fg, t, type CliRenderer, type StyledText } from "@opentui/core";
import { existsSync } from "node:fs";
import { edition } from "../core/app/edition.ts";
import { manifest } from "../core/app/manifest.ts";
import { hasService } from "../commands/service.ts";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import { statsForecast, statsHistory, statsItems, type HistoryPeriodKey } from "../service/api/routes/stats.ts";
import type { ForecastResult } from "../service/forecast.ts";
import { panel } from "../core/tui/components.ts";
import type { Theme } from "../core/tui/theme.ts";
import type { Screen } from "../core/tui/screen.ts";
import type { Inventory } from "../inventory.ts";
import { detectSystem } from "../system/detect.ts";
import { formatDuration, machineInfo, type MachineInfo } from "../system/info.ts";
import { LiveSampler, rate, sparkline, type LiveReading } from "../system/live.ts";
import { formatBytes } from "../tailscale/status.ts";
import { tr, type TextKey } from "./i18n.ts";
import { fit } from "./model.ts";
import { icon } from "./icons.ts";
import { meter, usageColor } from "./style.ts";

export { usageColor };

export const MACHINE_SECTIONS = ["overview", "cpu", "memory", "disk", "network", "containers"] as const;
export type MachineSection = (typeof MACHINE_SECTIONS)[number];
export const MACHINE_PERIODS: readonly HistoryPeriodKey[] = ["24h", "48h", "72h", "7d"];

/** Per-item period summary shown in TUI in place of a hover tooltip (spec 0059, DEC-007). */
export interface SeriesStatsSummary {
  last: string;
  min: string;
  max: string;
  count: number;
}

/** Computes last, min, max and sample count for a numeric series. */
export function formatSeriesStats(values: readonly number[], fmt: (value: number) => string): SeriesStatsSummary | undefined {
  if (!values.length) return undefined;
  let min = values[0]!;
  let max = values[0]!;
  for (let i = 1; i < values.length; i++) {
    const v = values[i]!;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return {
    last: fmt(values[values.length - 1]!),
    min: fmt(min),
    max: fmt(max),
    count: values.length,
  };
}

/** Character sparkline ending with a point marker (`•` solid for history, `◦` hollow for forecast). */
export function formatPointBar(values: number[], width: number, max = 100, marker: "•" | "◦" = "•"): string {
  if (!values.length) return "";
  const barWidth = Math.max(1, width - 1);
  return `${sparkline(values, barWidth, max)}${marker}`;
}

/** Compact last/min/max summary line adapted to 80, 100 and 130+ column terminals. */
export function formatSeriesRangeText(values: readonly number[], fmt: (value: number) => string, width: number): string {
  const stats = formatSeriesStats(values, fmt);
  if (!stats) return tr("mc.historyNoData");
  const base = `${tr("mc.statLast")} ${stats.last} · ${tr("mc.statMin")} ${stats.min} · ${tr("mc.statMax")} ${stats.max}`;
  if (width >= 95) {
    return `${base} · ${tr("mc.statPts", { n: stats.count })}`;
  }
  return base;
}

/** A panel body made of one text line per entry, rewritten on each refresh. */
function lines(renderer: CliRenderer, parent: BoxRenderable, color: Theme["text"]) {
  const box = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, minHeight: 0 });
  parent.add(box);
  return (content: Array<StyledText | string>) => {
    for (const child of box.getChildren()) box.remove(child);
    for (const c of content) box.add(new TextRenderable(renderer, { content: c, fg: color, height: 1, flexShrink: 0, wrapMode: "none" }));
  };
}

/** One series of the History panel: averages per step, oldest first. */
export interface HistorySeries {
  cpu: number[];
  /** Memory in use, in percent of the total of each reading. */
  mem: number[];
}

/** History kept by the service; `undefined` when `service.db` does not exist or cannot be read. */
export interface MachineHistory {
  hours6: HistorySeries;
  days7: HistorySeries;
}

/** Detailed history + 48h forecast snapshot for one section and period (spec 0059). */
export interface SectionHistorySnapshot {
  period: HistoryPeriodKey;
  cpu: number[];
  cpuForecast: ForecastResult;
  load1: number[];
  load1Forecast: ForecastResult;
  mem: number[];
  memForecast: ForecastResult;
  swap: number[];
  diskMount?: string;
  diskUsed: number[];
  diskForecast?: ForecastResult;
  netIface?: string;
  netRx: number[];
  netTx: number[];
  netRxForecast?: ForecastResult;
  containers: Array<{ name: string; image: string; state: string; cpu_pct: number; mem_used: number; history: number[]; forecast: ForecastResult }>;
}

/** Reads the 6 hours (one point per minute) and the 7 days (one per hour) the web charts show. */
export function readMachineHistory(memTotal: number, nowMs = Date.now()): MachineHistory | undefined {
  const path = serviceDbPath();
  if (!existsSync(path)) return undefined;
  try {
    const db = openServiceDb({ readonly: true, path });
    try {
      const series = (seconds: number, step: number): HistorySeries => {
        const from = String(nowMs - seconds * 1000);
        const avg = (metric: string) => statsHistory(db, { metric, from, step }, nowMs).points.map((point) => point.avg);
        return { cpu: avg("cpu").map(Math.round), mem: avg("mem_used").map((used) => (memTotal ? Math.round((used / memTotal) * 100) : 0)) };
      };
      return { hours6: series(6 * 3600, 60), days7: series(7 * 86_400 - 60, 3600) };
    } finally {
      db.close();
    }
  } catch {
    return undefined;
  }
}

/** Reads section history for `period` and 48h forecast from `service.db` (spec 0059). */
export function readMachineSectionHistory(period: HistoryPeriodKey, memTotal: number, nowMs = Date.now()): SectionHistorySnapshot | undefined {
  const path = serviceDbPath();
  if (!existsSync(path)) return undefined;
  try {
    const db = openServiceDb({ readonly: true, path });
    try {
      const avg = (metric: string) => statsHistory(db, { metric, period }, nowMs).points.map((p) => p.avg);
      const pctOf = (values: number[], total: number) => values.map((v) => (total > 0 ? Math.round((v / total) * 100) : 0));
      const items = statsItems(db, true, nowMs);
      const mount = items.mounts.find((m) => m.mount === "/") ?? items.mounts[0];
      const iface = items.interfaces.find((i) => i.iface !== "lo") ?? items.interfaces[0];
      const containers = items.containers.slice(0, 6).map((c) => ({
        name: c.name,
        image: c.image,
        state: c.state,
        cpu_pct: c.cpu_pct,
        mem_used: c.mem_used,
        history: avg(`container_cpu:${c.name}`).map(Math.round),
        forecast: statsForecast(db, { metric: `container_cpu:${c.name}`, horizon: "48" }, nowMs),
      }));
      return {
        period,
        cpu: avg("cpu").map(Math.round),
        cpuForecast: statsForecast(db, { metric: "cpu", horizon: "48" }, nowMs),
        load1: avg("load1"),
        load1Forecast: statsForecast(db, { metric: "load1", horizon: "48" }, nowMs),
        mem: pctOf(avg("mem_used"), memTotal),
        memForecast: statsForecast(db, { metric: "mem_used", horizon: "48" }, nowMs),
        swap: avg("swap_used"),
        diskMount: mount?.mount,
        diskUsed: mount ? pctOf(avg(`disk_used:${mount.mount}`), mount.size) : [],
        diskForecast: mount ? statsForecast(db, { metric: `disk_used:${mount.mount}`, horizon: "48" }, nowMs) : undefined,
        netIface: iface?.iface,
        netRx: iface ? avg(`net_rx:${iface.iface}`) : [],
        netTx: iface ? avg(`net_tx:${iface.iface}`) : [],
        netRxForecast: iface ? statsForecast(db, { metric: `net_rx:${iface.iface}`, horizon: "48" }, nowMs) : undefined,
        containers,
      };
    } finally {
      db.close();
    }
  } catch {
    return undefined;
  }
}

export const machineScreen: Screen = (() => {
  let history: MachineHistory | undefined;
  let sectionSnap: SectionHistorySnapshot | undefined;
  let historyAt = 0;
  let section: MachineSection = "overview";
  let period: HistoryPeriodKey = "24h";
  let info: MachineInfo | undefined;
  let detected: ReturnType<typeof detectSystem> | undefined;
  let sampler = new LiveSampler();
  let live: LiveReading | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let refresh = () => {};

  return {
    id: "machine",
    get title() {
      return tr("tab.machine");
    },
    description: "System, CPU, memory, disks, network, containers, 7-day history and 48h forecast, live",
    get keys() {
      return [
        { key: "[/]", action: tr("mc.key.section"), press: "]" },
        { key: "p", action: tr("mc.key.period"), press: "p" },
        { key: "u", action: tr("key.refresh"), press: "u" },
      ];
    },
    mount: ({ renderer, theme }) => {
      const cores = machineInfo().cores;
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, paddingTop: 1 });
      const navBar = new BoxRenderable(renderer, { flexDirection: "row", height: 1, flexShrink: 0, paddingLeft: 1 });
      const navText = new TextRenderable(renderer, { content: "", fg: theme.text, height: 1, wrapMode: "none" });
      navBar.add(navText);
      root.add(navBar);

      const body = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, minHeight: 0 });
      root.add(body);

      const renderOverview = () => {
        for (const child of body.getChildren()) body.remove(child);
        const row = (height?: number) => new BoxRenderable(renderer, { flexDirection: "row", gap: 2, ...(height ? { height, flexShrink: 0 } : { flexGrow: 1, minHeight: 6 }) });
        const box = (title: TextKey, grow: number, parent: BoxRenderable, active = false, glyph = "") => {
          const p = panel(renderer, theme, { title: `${icon(glyph)}  ${tr(title)}`, flexGrow: grow, flexBasis: 0, active });
          p.add(new BoxRenderable(renderer, { height: 1, flexShrink: 0 }));
          parent.add(p);
          return lines(renderer, p, theme.text);
        };
        const r1Height = Math.max(12, 11 + Math.ceil(cores / 2));
        const r1 = row(r1Height);
        const r2 = row(9);
        const r3 = row();
        const sys = box("mc.system", 2, r1, true, "machine");
        const cpu = box("mc.cpuTitle", 3, r1, false, "cpu");
        const mem = box("mc.memory", 2, r2, false, "memory");
        const net = box("mc.network", 3, r2, false, "network");
        const hist = hasService() ? box("mc.history", 3, r2, false, "history") : undefined;
        const disk = box("mc.disks", 2, r3, false, "disk");
        const proc = box("mc.processes", 3, r3, false, "process");
        body.add(r1);
        body.add(r2);
        body.add(r3);
        return { sys, cpu, mem, net, hist, disk, proc, r1Height };
      };

      const renderDetail = () => {
        for (const child of body.getChildren()) body.remove(child);
        const titleKey = `mc.sec.${section}` as TextKey;
        const secGlyph = section === "cpu" ? "cpu" : section === "memory" ? "memory" : section === "disk" ? "disk" : section === "network" ? "network" : section === "containers" ? "containers" : "history";
        const p = panel(renderer, theme, { title: `${icon(secGlyph)}  ${tr(titleKey)} · ${tr(`mc.p${period}` as TextKey)}`, flexGrow: 1, active: true });
        p.add(new BoxRenderable(renderer, { height: 1, flexShrink: 0 }));
        body.add(p);
        return lines(renderer, p, theme.text);
      };

      let overviewPanels = renderOverview();
      let detailLines: ((content: Array<StyledText | string>) => void) | undefined;
      let mountedSection: MachineSection = "overview";

      refresh = () => {
        if (!info) info = machineInfo();
        if (!live) live = sampler.tick();
        const m = info;
        const l = live;
        const dim = fg(theme.textDim);
        const strong = fg(theme.textStrong);
        const k = (key: TextKey, w = 14) => dim(fit(tr(key), w));
        const pct = (v: number) => fg(usageColor(theme, v))(`${String(v).padStart(3)}%`);
        detected ??= detectSystem((edition().inventory as Inventory).systems);

        const secIcon = (sec: MachineSection) =>
          icon(sec === "overview" ? "machine" : sec === "cpu" ? "cpu" : sec === "memory" ? "memory" : sec === "disk" ? "disk" : sec === "network" ? "network" : "containers");
        const navParts = MACHINE_SECTIONS.map((sec) => {
          const g = secIcon(sec);
          const label = `${g ? `${g} ` : ""}${tr(`mc.sec.${sec}` as TextKey)}`;
          return sec === section ? bold(bg(theme.keyBackground)(fg(theme.keyText)(`[ ${label} ]`))) : dim(label);
        });
        const periodLabel = tr(`mc.p${period}` as TextKey);
        navText.content = t`${navParts[0]!}  ${navParts[1]!}  ${navParts[2]!}  ${navParts[3]!}  ${navParts[4]!}  ${navParts[5]!}   ${dim("│")}  ${fg(theme.accentSecondary)(periodLabel)}`;

        if (hasService() && (Date.now() - historyAt > 60_000 || sectionSnap?.period !== period)) {
          history = readMachineHistory(l.memTotal);
          sectionSnap = readMachineSectionHistory(period, l.memTotal);
          historyAt = Date.now();
        }

        if (mountedSection !== section) {
          mountedSection = section;
          if (section === "overview") {
            overviewPanels = renderOverview();
            detailLines = undefined;
          } else {
            detailLines = renderDetail();
          }
        }

        if (section === "overview") {
          const { sys, cpu, mem, net, hist, disk, proc, r1Height } = overviewPanels;
          sys([
            t`${bold(strong(m.hostname))}`,
            t`${dim(detected.name)}`,
            "",
            t`${k("mc.kernel")}${strong(m.kernel)}`,
            t`${k("mc.virt")}${strong(m.virtualization || "-")}  ${dim(m.arch)}`,
            t`${k("user.variant")}${strong(detected.variant ? tr(`variant.${detected.variant}` as TextKey) : "-")}`,
            t`${k("mc.uptime")}${fg(theme.accent)(formatDuration(l.uptimeSec))}`,
            t`${k("user.user")}${strong(m.user)}  ${dim(m.shell)}`,
            t`${k("mc.timezone")}${strong(m.timezone)}`,
            t`${k("mc.processCount")}${strong(String(l.processCount || "-"))}`,
          ]);

          const [cpuOn, cpuOff] = meter(theme, l.cpu, 100, 30);
          const loadPct = Math.round((l.load[0] / Math.max(m.cores, 1)) * 100);
          const temp = l.temps.length ? l.temps.map((x) => `${x.name} ${x.celsius}°C`).join("  ") : tr("mc.noTemp");
          const coreLines: StyledText[] = [];
          for (let i = 0; i < l.perCore.length; i += 2) {
            const a = l.perCore[i]!;
            const b = l.perCore[i + 1];
            const [aOn, aOff] = meter(theme, a, 100, 12);
            if (b === undefined) coreLines.push(t`${dim(`core ${String(i).padStart(2)}`)} ${aOn}${aOff} ${pct(a)}`);
            else {
              const [bOn, bOff] = meter(theme, b, 100, 12);
              coreLines.push(t`${dim(`core ${String(i).padStart(2)}`)} ${aOn}${aOff} ${pct(a)}     ${dim(`core ${String(i + 1).padStart(2)}`)} ${bOn}${bOff} ${pct(b)}`);
            }
          }
          cpu([
            t`${dim(fit(m.cpuModel, 44))}  ${dim(`${m.cores} ${tr("mc.cores")}`)}`,
            "",
            t`${k("mc.cpu", 10)}${cpuOn}${cpuOff} ${bold(fg(usageColor(theme, l.cpu))(`${l.cpu}%`))}`,
            t`${k("mc.history", 10)}${fg(theme.accent)(sparkline(l.cpuHistory, 40))}`,
            t`${k("mc.load", 10)}${fg(usageColor(theme, loadPct))(l.load.map((x) => x.toFixed(2)).join("  "))}  ${dim("1 · 5 · 15 min")}`,
            t`${k("mc.temp", 10)}${dim(temp)}`,
            "",
            ...coreLines,
          ]);

          const memPct = l.memTotal ? Math.round((l.memUsed / l.memTotal) * 100) : 0;
          const swapPct = l.swapTotal ? Math.round((l.swapUsed / l.swapTotal) * 100) : 0;
          const [mOn, mOff] = meter(theme, memPct, 100, 22);
          const [sOn, sOff] = meter(theme, swapPct, 100, 22);
          mem([
            t`${k("mc.ram", 9)}${mOn}${mOff} ${bold(fg(usageColor(theme, memPct))(`${memPct}%`))}`,
            t`${dim(" ".repeat(9))}${dim(`${formatBytes(l.memUsed)} / ${formatBytes(l.memTotal)}`)}`,
            t`${k("mc.swap", 9)}${sOn}${sOff} ${fg(l.swapTotal ? usageColor(theme, swapPct) : theme.textDim)(l.swapTotal ? `${swapPct}%` : tr("ts.none"))}`,
            t`${dim(" ".repeat(9))}${dim(l.swapTotal ? `${formatBytes(l.swapUsed)} / ${formatBytes(l.swapTotal)}` : "")}`,
            t`${k("mc.history", 10)}${fg(theme.accentSecondary)(sparkline(l.memHistory, 30))}`,
          ]);

          const addresses = m.interfaces.slice(0, 3).map((i) => t`${dim(fit(i.name, 13))}${dim(i.addresses.filter((a) => !a.startsWith("fe80")).join("  "))}`);
          net([
            ...l.net.slice(0, 4).map((n) => t`${strong(fit(n.name, 13))}${fg(theme.ok)(`↓ ${fit(rate(n.rxPerSec), 12)}`)}${fg(theme.accent)(`↑ ${fit(rate(n.txPerSec), 12)}`)}${dim(`${formatBytes(n.rxTotal)} ↓  ${formatBytes(n.txTotal)} ↑`)}`),
            ...(addresses.length ? [""] : []),
            ...addresses,
          ]);

          if (hist) {
            const width = Math.max(6, Math.floor(((renderer.width - 8) * 3) / 8) - 22);
            const spark = (values: number[], color: Theme["accent"]) => (values.length ? fg(color)(sparkline(values, width)) : dim(tr("mc.historyNoData")));
            const last = (values: number[]) => (values.length ? pct(values[values.length - 1]!) : "");
            if (!history) hist([t`${dim(tr("mc.historyInstall"))}`, t`${fg(theme.accent)(`${manifest.bin} ${edition().id} service install`)}`]);
            else
              hist([
                t`${k("mc.cpu", 7)}${dim(fit(tr("mc.h6"), 9))}${spark(history.hours6.cpu, theme.accent)} ${last(history.hours6.cpu)}`,
                t`${dim(" ".repeat(7))}${dim(fit(tr("mc.d7"), 9))}${spark(history.days7.cpu, theme.accent)}`,
                t`${k("mc.ram", 7)}${dim(fit(tr("mc.h6"), 9))}${spark(history.hours6.mem, theme.accentSecondary)} ${last(history.hours6.mem)}`,
                t`${dim(" ".repeat(7))}${dim(fit(tr("mc.d7"), 9))}${spark(history.days7.mem, theme.accentSecondary)}`,
                ...(history.hours6.cpu.length ? [] : ["", t`${dim(tr("mc.historyEmpty"))}`]),
              ]);
          }

          disk([
            ...m.disks.slice(0, 3).map((d) => {
              const [on, off] = meter(theme, d.percent, 100, 14);
              return t`${strong(fit(d.mount, 12))}${on}${off} ${pct(d.percent)}  ${dim(`${formatBytes(d.availKb * 1024)} ${tr("mc.free").toLowerCase()}`)}`;
            }),
            ...(l.disks.length ? [""] : []),
            ...l.disks.slice(0, 3).map((d) => t`${dim(fit(d.name, 12))}${fg(theme.ok)(`R ${fit(rate(d.readPerSec), 12)}`)}${fg(theme.warn)(`W ${rate(d.writePerSec)}`)}`),
          ]);

          proc([
            t`${dim(`${fit("PID", 9)}${fit(tr("mc.procName"), 24)}${fit("CPU", 9)}${fit("MEM", 9)}RSS`)}`,
            ...l.processes.slice(0, Math.max(3, renderer.height - r1Height - 9 - 14)).map((p) => t`${dim(fit(String(p.pid), 9))}${strong(fit(p.name, 24))}${fg(usageColor(theme, Math.min(100, p.cpu)))(fit(`${p.cpu.toFixed(1)}%`, 9))}${fg(usageColor(theme, p.mem * 4))(fit(`${p.mem.toFixed(1)}%`, 9))}${dim(formatBytes(p.rssKb * 1024))}`),
          ]);
          return;
        }

        // Detailed section view (CPU & load, Memory, Disk, Network, Containers)
        if (!detailLines) detailLines = renderDetail();
        const chartW = Math.max(14, Math.min(42, renderer.width - 44));
        const fcW = Math.max(8, Math.floor(chartW / 3));
        const chartBlock = (
          label: string,
          histVals: number[],
          fc: ForecastResult | undefined,
          fmt: (v: number) => string,
          suffix: string,
          scale = 1,
          maxScale = 100,
        ): StyledText[] => {
          const effectiveMax = maxScale > 0 ? maxScale : Math.max(1, ...histVals);
          const histPart = histVals.length ? fg(theme.accent)(formatPointBar(histVals, chartW, effectiveMax, "•")) : dim(tr("mc.historyNoData"));
          const rangeText = formatSeriesRangeText(histVals, fmt, renderer.width);
          const summaryLine = t`${dim(" ".repeat(14))}${dim(rangeText)}`;
          if (!fc || fc.status !== "ok") {
            return [
              t`${dim(fit(label, 14))}${histPart}  ${dim("│")}  ${dim(tr("mc.forecastInsufficient"))}`,
              summaryLine,
            ];
          }
          const fcVals = fc.points.map((p) => (scale > 0 ? Math.round((p.value / scale) * 100) : p.value));
          const fcMax = maxScale > 0 ? maxScale : Math.max(1, ...fcVals);
          const endVal = fcVals.at(-1) ?? 0;
          return [
            t`${dim(fit(label, 14))}${histPart} ${dim("│")} ${fg(theme.accentSecondary)(formatPointBar(fcVals, fcW, fcMax, "◦"))} ${dim(`+48h ${fmt(endVal)}${suffix}`)}`,
            summaryLine,
          ];
        };

        if (!sectionSnap) {
          detailLines([
            t`${dim(tr("mc.historyInstall"))}`,
            t`${fg(theme.accent)(`${manifest.bin} ${edition().id} service install`)}`,
          ]);
          return;
        }

        if (section === "cpu") {
          const [cpuOn, cpuOff] = meter(theme, l.cpu, 100, 28);
          detailLines([
            t`${k("mc.cpu", 14)}${cpuOn}${cpuOff} ${bold(fg(usageColor(theme, l.cpu))(`${l.cpu}%`))}   ${dim("load:")} ${strong(l.load.map((x) => x.toFixed(2)).join(" · "))}`,
            "",
            ...chartBlock(tr("mc.cpu"), sectionSnap.cpu, sectionSnap.cpuForecast, (v) => `${Math.round(v)}%`, "", 0, 100),
            ...chartBlock(tr("mc.load"), sectionSnap.load1, sectionSnap.load1Forecast, (v) => v.toFixed(2), "", 0, 0),
          ]);
        } else if (section === "memory") {
          const memPct = l.memTotal ? Math.round((l.memUsed / l.memTotal) * 100) : 0;
          const [mOn, mOff] = meter(theme, memPct, 100, 28);
          detailLines([
            t`${k("mc.ram", 14)}${mOn}${mOff} ${bold(fg(usageColor(theme, memPct))(`${memPct}%`))}  ${dim(`${formatBytes(l.memUsed)} / ${formatBytes(l.memTotal)}`)}`,
            "",
            ...chartBlock(tr("mc.ram"), sectionSnap.mem, sectionSnap.memForecast, (v) => `${Math.round(v)}%`, "", l.memTotal, 100),
          ]);
        } else if (section === "disk") {
          const fc = sectionSnap.diskForecast;
          const etaLine =
            fc?.status === "ok" && fc.full_at && fc.days_to_full
              ? t`${fg(theme.warn)(tr("mc.diskFull", { days: String(fc.days_to_full), date: fc.full_at.slice(0, 10) }))}`
              : t`${dim(tr("mc.diskStable"))}`;
          detailLines([
            ...m.disks.slice(0, 4).map((d) => {
              const [on, off] = meter(theme, d.percent, 100, 18);
              return t`${strong(fit(d.mount, 14))}${on}${off} ${pct(d.percent)}  ${dim(`${formatBytes(d.availKb * 1024)} ${tr("mc.free").toLowerCase()}`)}`;
            }),
            "",
            ...chartBlock(sectionSnap.diskMount ?? "/", sectionSnap.diskUsed, fc, (v) => `${Math.round(v)}%`, "", fc?.capacity ?? 0, 100),
            etaLine,
          ]);
        } else if (section === "network") {
          detailLines([
            ...l.net.slice(0, 4).map((n) => t`${strong(fit(n.name, 14))}${fg(theme.ok)(`↓ ${fit(rate(n.rxPerSec), 12)}`)}${fg(theme.accent)(`↑ ${fit(rate(n.txPerSec), 12)}`)}`),
            "",
            ...chartBlock(`${sectionSnap.netIface ?? "eth0"} RX`, sectionSnap.netRx, sectionSnap.netRxForecast, (v) => rate(v), "", 0, 0),
          ]);
        } else if (section === "containers") {
          if (!sectionSnap.containers.length) {
            detailLines([t`${dim(tr("mc.containersEmpty"))}`]);
          } else {
            const wide = renderer.width >= 100;
            detailLines([
              t`${dim(`${fit("CONTAINER", 16)}${fit("STATE", 9)}${fit("CPU", 7)}${fit("RAM", 11)}${tr("mc.history")}• │ ${tr("mc.forecast")}◦`)}`,
              ...sectionSnap.containers.flatMap((c) => {
                const histSpark = c.history.length ? fg(theme.accent)(formatPointBar(c.history, wide ? 16 : 12, 100, "•")) : dim("-");
                const fcSpark = c.forecast.status === "ok" ? fg(theme.accentSecondary)(formatPointBar(c.forecast.points.map((p) => p.value), 8, 100, "◦")) : dim("-");
                const stats = formatSeriesStats(c.history, (v) => `${Math.round(v)}%`);
                const rangeSuffix = wide && stats ? dim(`  ${tr("mc.statMin")} ${stats.min} ${tr("mc.statMax")} ${stats.max}`) : "";
                const main = t`${strong(fit(c.name, 16))}${fg(c.state === "running" ? theme.ok : theme.textDim)(fit(c.state, 9))}${fit(`${c.cpu_pct.toFixed(1)}%`, 7)}${fit(formatBytes(c.mem_used), 11)}${histSpark} ${dim("│")} ${fcSpark}${rangeSuffix}`;
                if (!wide && stats) {
                  return [main, t`${dim(" ".repeat(16))}${dim(`${tr("mc.statLast")} ${stats.last} · ${tr("mc.statMin")} ${stats.min} · ${tr("mc.statMax")} ${stats.max}`)}`];
                }
                return [main];
              }),
            ]);
          }
        }
      };

      refresh();
      return root;
    },
    onEnter: () => {
      info = machineInfo();
      detected = undefined;
      sampler = new LiveSampler();
      live = undefined;
      section = "overview";
      period = "24h";
      historyAt = 0;
      refresh();
      if (timer) clearInterval(timer);
      timer = setInterval(() => {
        live = sampler.tick();
        refresh();
      }, 1000);
      timer.unref?.();
    },
    onLeave: () => {
      if (timer) clearInterval(timer);
      timer = undefined;
    },
    onKey: (name) => {
      if (name === "u") {
        info = machineInfo();
        historyAt = 0;
        live = sampler.tick();
        refresh();
        return true;
      }
      if (name === "]" || name === "right") {
        const idx = (MACHINE_SECTIONS.indexOf(section) + 1) % MACHINE_SECTIONS.length;
        section = MACHINE_SECTIONS[idx]!;
        refresh();
        return true;
      }
      if (name === "[" || name === "left") {
        const idx = (MACHINE_SECTIONS.indexOf(section) - 1 + MACHINE_SECTIONS.length) % MACHINE_SECTIONS.length;
        section = MACHINE_SECTIONS[idx]!;
        refresh();
        return true;
      }
      if (name === "p") {
        const idx = (MACHINE_PERIODS.indexOf(period) + 1) % MACHINE_PERIODS.length;
        period = MACHINE_PERIODS[idx]!;
        historyAt = 0;
        refresh();
        return true;
      }
      return false;
    },
  };
})();
