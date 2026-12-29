/**
 * Home of the TUI: a bento grid with one card per module (no tabs).
 *
 *   → next step (click to open where it is done)
 *   ┌ 1 Inventory ───────────────┐┌ 4 Doctor ─────────┐
 *   └────────────────────────────┘└───────────────────┘
 *   ┌ 5 Tailscale ┐┌ 3 User ┐┌ 6 Logs ┐┌ 7 About ┐
 *   └─────────────┘└────────┘└────────┘└─────────┘
 *
 * Each card sums up its module. Arrows or h/j/k/l move the selection, Enter
 * or space opens the selected module, a click opens the clicked one and the
 * number keys open a module from anywhere (handled by the TUI assembly). The
 * cards read only local state, so the Home opens instantly; the Tailscale
 * card fills in when `tailscale status` answers. On Windows and WSL the first
 * row gains the `wsl` card, on Omarchy the `qemu` card, filled when the
 * list of distributions or virtual machines answers. The editions with Proxmox
 * (spec 0090) have a third row, and their Proxmox card reads the registered
 * servers while the Home is shown. Ansible (spec 0109) sits beside it, or in
 * the first row on macOS and WSL, and reads only the registered projects and
 * their keys: the Home never calls Ansible.
 */
import { BoxRenderable, StyledText, TextRenderable, bold, fg, t } from "@opentui/core";
import { checkForUpdate, updateChannel, type UpdateStatus } from "../state/update.ts";
import { manifest } from "../core/app/manifest.ts";
import { edition } from "../core/app/edition.ts";
import { keyedModules } from "../core/tui/screens/ids.ts";
import { panel } from "../core/tui/components.ts";
import type { Screen, ScreenContext } from "../core/tui/screen.ts";
import type { Inventory } from "../inventory.ts";
import { detectSystem } from "../system/detect.ts";
import { readState } from "../state/store.ts";
import type { InitRecord } from "../init/plan.ts";
import { missingPrerequisites } from "../init/plan.ts";
import type { SelectedItem } from "../ops/inventory-ops.ts";
import { homedir } from "../system/home.ts";
import { migrationOpen } from "../legacy/migration.ts";
import { agentAliasesEnabled } from "../shell/config.ts";
import { collect } from "../tailscale/status.ts";
import { formatDuration, machineInfo } from "../system/info.ts";
import { LiveSampler, rate, sparkline, type LiveReading } from "../system/live.ts";
import { meter, usageColor } from "./style.ts";
import { tailscaleSummary } from "./tailscale.ts";
import { dockerSummary } from "./docker-summary.ts";
import { connectionState, failureText, percentOf, readViews, totalsOf, type ConnectionView } from "./proxmox-data.ts";
import { readProjects, type ProjectView } from "./ansible-data.ts";
import { projectState } from "./ansible-panels.ts";
import { machinesHomeSummary } from "./machines-data.ts";
import { listVirtual, type Instance } from "./virtual.ts";
import { clean, stateOf } from "./virtual-details.ts";
import { checklistText } from "./screens.ts";
import { findingText, tr, tuiLanguage, type TextKey } from "./i18n.ts";
import { machineFindings } from "../commands/maintenance.ts";
import type { Finding } from "../ops/maintenance.ts";
import { icon } from "./icons.ts";
import { machineSnapshot, nextStep } from "../overview.ts";
import { currentGroups, fit, inventoryModel, logEvents, logFiles, runLabel, statusCounts, sudoWithoutPassword, userChecklist, userName } from "./model.ts";

/** Card layout in reading order: rows of module ids with their relative widths. */
export const BENTO: Array<Array<{ id: string; grow: number }>> = [
  [
    { id: "inventory", grow: 3 },
    { id: "doctor", grow: 2 },
    { id: "machine", grow: 2 },
  ],
  [
    { id: "tailscale", grow: 2 },
    { id: "user", grow: 2 },
    { id: "logs", grow: 2 },
    { id: "about", grow: 2 },
  ],
];

/**
 * Title of a card that fits its width: the border drops a title longer than
 * the card, so on narrow terminals the name is cut with an ellipsis and, at
 * last, only the number stays. A module past the tenth has no key, so its
 * title has no number. Exported for tests.
 */
export function cardTitle(glyph: string, number: number | undefined, title: string, width = 0): string {
  const head = number === undefined ? ` ${glyph}  ` : ` ${glyph}  ${number} `;
  const full = `${head}${title} `;
  const room = width - 4;
  if (!width || full.length <= room) return full;
  // A name that does not fit whole drops the icon first (spec 0118): the letters of the name say more than the glyph.
  const bare = number === undefined ? " " : ` ${number} `;
  if (`${bare}${title} `.length <= room) return `${bare}${title} `;
  const rest = room - bare.length - 1;
  return rest >= 2 ? `${bare}${title.slice(0, rest - 1)}… ` : ` ${number ?? glyph} `;
}

/** Grid of an edition: the `wsl` or `qemu` module joins the first row; cards of modules the edition lacks leave. */
export function bentoFor(modules: readonly Screen[]): Array<Array<{ id: string; grow: number }>> {
  const virtual = modules.find((screen) => screen.id === "wsl" || screen.id === "qemu");
  // Docker (spec 0034) closes the second row on the editions that have the module.
  const docker = modules.some((screen) => screen.id === "docker");
  // Service (spec 0033), the last module (key 9, or 0 as the tenth), closes the first row. Where the card of the
  // edition already sits there (QEMU on Omarchy), it closes the second row: five cards would cut the Machine card at 100 columns.
  const service = modules.some((screen) => screen.id === "service");
  const card = { id: "service", grow: 2 };
  const proxmox = modules.some((screen) => screen.id === "proxmox");
  // Ansible (spec 0109) goes beside Proxmox; macOS and WSL, without the third row, have room for it in the first one.
  const ansible = modules.some((screen) => screen.id === "ansible") ? [{ id: "ansible", grow: 2 }] : [];
  // Machines (spec 0118) follows Ansible in the third row of the editions with the service.
  const machines = modules.some((screen) => screen.id === "machines") ? [{ id: "machines", grow: 2 }] : [];
  const first = [...BENTO[0]!, ...(virtual ? [{ id: virtual.id, grow: 2 }] : service ? [card] : []), ...(proxmox ? [] : ansible)];
  const last = [...(docker ? [{ id: "docker", grow: 2 }] : []), ...(service && virtual ? [card] : [])];
  // Proxmox (spec 0090) opens a third row with Docker and Service: six or seven cards in the second one would not fit 80 columns.
  // With five cards in the third row (Omarchy), the numbered ones, Docker and Service, get the room their titles need at 80 columns.
  const third = [{ id: "proxmox", grow: 2 }, ...ansible, ...machines, ...last];
  if (third.length > 4) for (const cell of third) if (cell.id === "docker" || cell.id === "service") cell.grow = 3;
  const grid = proxmox ? [first, [...BENTO[1]!], third] : virtual || docker || service || ansible.length ? [first, [...BENTO[1]!, ...last]] : BENTO;
  const ids = new Set(modules.map((screen) => screen.id));
  if (grid.every((cells) => cells.every((cell) => ids.has(cell.id)))) return grid;
  return grid.map((cells) => cells.filter((cell) => ids.has(cell.id))).filter((cells) => cells.length);
}

/** Moves the selection in the grid; returns [row, column]. */
export function moveInBento(row: number, col: number, key: string, grid = BENTO): [number, number] {
  const rows = grid.length;
  if (key === "left" || key === "h") return [row, Math.max(0, col - 1)];
  if (key === "right" || key === "l") return [row, Math.min(grid[row]!.length - 1, col + 1)];
  const nextRow = key === "up" || key === "k" ? Math.max(0, row - 1) : key === "down" || key === "j" ? Math.min(rows - 1, row + 1) : row;
  if (nextRow === row) return [row, col];
  // Keep the horizontal position: the card whose span covers the same share of the width.
  const share = (r: number, c: number) => grid[r]!.slice(0, c).reduce((s, x) => s + x.grow, 0) / grid[r]!.reduce((s, x) => s + x.grow, 0);
  const target = share(row, col);
  let best = 0;
  grid[nextRow]!.forEach((_, c) => {
    if (share(nextRow, c) <= target + 1e-9) best = c;
  });
  return [nextRow, best];
}

export function createHomeScreen(modules: () => readonly Screen[]): Screen {
  let grid = BENTO;
  let row = 0;
  let col = 0;
  let refresh = (_full?: boolean) => {};
  let context: ScreenContext | undefined;
  let fast: ReturnType<typeof setInterval> | undefined;
  let slow: ReturnType<typeof setInterval> | undefined;
  let pollTailscale = () => {};
  let pollVirtual = () => {};
  let pollProxmox = () => {};
  let readAnsible = () => {};
  let sampler = new LiveSampler();
  let live: LiveReading | undefined;
  let update: UpdateStatus | undefined;
  const numberOf = (id: string) => modules().findIndex((m) => m.id === id) + 1;
  /** Key that opens the module: 1 to 9, 0 for the tenth and none after it. */
  const keyOf = (id: string) => {
    const position = keyedModules(modules()).findIndex((m) => m.id === id) + 1;
    return position === 0 || position > 10 ? undefined : position % 10;
  };
  const titleOf = (id: string) => modules().find((m) => m.id === id)?.title ?? id;

  return {
    id: "overview",
    get title() {
      return tr("tab.overview");
    },
    description: "Bento grid with one card per module",
    get keys() {
      return [
        { key: "←↑↓→", action: tr("home.move") },
        { key: "enter", action: tr("home.open"), press: "return" },
        { key: "u", action: tr("key.refresh"), press: "u" },
        // Spec 0048: the Migration screen, with the pending mark, while the migration is possible.
        ...(migrationOpen() ? [{ key: "M", action: `● ${tr("mig.title")}`, press: "M" }] : []),
      ];
    },
    mount: (ctx) => {
      context = ctx;
      grid = bentoFor(modules());
      const virtual = grid[0]!.find((cell) => cell.id === "wsl" || cell.id === "qemu")?.id as "wsl" | "qemu" | undefined;
      row = Math.min(row, grid.length - 1);
      col = Math.min(col, grid[row]!.length - 1);
      const { renderer, theme } = ctx;
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, paddingTop: 1 });
      const next = new TextRenderable(renderer, { content: "", height: 1, flexShrink: 0, wrapMode: "none" });
      root.add(next);
      const bodies = new Map<string, (content: Array<StyledText | string>) => void>();
      const cards = new Map<string, BoxRenderable>();
      grid.forEach((cells, r) => {
        // Fixed heights keep the grid compact; on short terminals the rows shrink.
        const rowBox = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, ...(r === 0 ? { height: 18, flexShrink: 1 } : { flexGrow: 1 }), minHeight: grid.length > 2 ? 5 : 6 });
        cells.forEach((cell, c) => {
          const card = panel(renderer, theme, { title: "", flexGrow: cell.grow, flexBasis: 0 });
          card.add(new BoxRenderable(renderer, { height: 1, flexShrink: 0 }));
          const bodyBox = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, minHeight: 0, overflow: "hidden" });
          card.add(bodyBox);
          // Preserva o alvo do clique quando os dados chegam entre a renderização e o mouse.
          const lines: TextRenderable[] = [];
          const body = (content: Array<StyledText | string>) => {
            while (lines.length > content.length) lines.pop()!.destroy();
            content.forEach((value, index) => {
              const existing = lines[index];
              if (existing) {
                existing.content = value;
              } else {
                const line = new TextRenderable(renderer, { content: value, fg: theme.text, flexShrink: 0, wrapMode: "word" });
                bodyBox.add(line);
                lines.push(line);
              }
            });
          };
          card.onMouseDown = (e) => {
            e.stopPropagation();
            row = r;
            col = c;
            ctx.open(cell.id);
          };
          rowBox.add(card);
          bodies.set(cell.id, body);
          cards.set(cell.id, card);
        });
        root.add(rowBox);
      });

      let tailscale: ReturnType<typeof tailscaleSummary> | undefined;
      let virtualItems: Instance[] | undefined;
      let virtualError = "";
      let readingVirtual = false;
      let proxmoxViews: ConnectionView[] | undefined;
      let proxmoxError = false;
      let readingProxmox = false;
      let ansibleViews: ProjectView[] | undefined;
      let ansibleError = false;
      let machinesCache: { at: number; summary: ReturnType<typeof machinesHomeSummary> } | undefined;
      let tailnetLine = "";
      let tailscaleIp = "";
      let tailscaleOnline: string[] = [];
      let nextTarget = "inventory";
      next.onMouseDown = (e) => {
        e.stopPropagation();
        ctx.open(nextTarget);
      };

      // Local state is read when the Home opens, after an action and on u; the
      // live timer only redraws the Machine card from the sampler.
      const gather = machineSnapshot;
      let snapshot: ReturnType<typeof gather> | undefined;
      let snapshotAt = 0;

      const paint = (full = false) => {
        if (renderer.isDestroyed) return;
        // A full refresh re-reads the state; two in a row (mount, then enter) read it once.
        // A migration that ended since the last read (spec 0048) changes the next step at once.
        if (!snapshot || (full && Date.now() - snapshotAt > 500) || snapshot.migration.available !== migrationOpen()) {
          snapshot = gather();
          snapshotAt = Date.now();
        }
        const { history, detected, config, initOk, counts, done, findings, migration, problems, warnings, checklist, pending, files, lastEvents, failed, categories, mi } = snapshot;
        const dim = fg(theme.textDim);
        const strong = fg(theme.textStrong);

        // Next step banner, clickable.
        const step = nextStep({ hasInventory: Boolean(numberOf("inventory")), virtual, v1Pending: migration.available, initOk, failed: counts.failed, outdated: counts.outdated, done });
        nextTarget = step.target;
        const nextGlyph = icon("nextStep") || "→";
        next.content = t`${fg(theme.accent)(` ${nextGlyph} `)}${strong(tr(step.key as TextKey))}`;

        if (!live) live = sampler.tick();
        const l = live;
        const memPct = l.memTotal ? Math.round((l.memUsed / l.memTotal) * 100) : 0;
        const rootDisk = mi.disks.find((d) => d.mount === "/") ?? mi.disks[0];
        const loadPct = Math.round((l.load[0] / Math.max(mi.cores, 1)) * 100);
        const lbl = (text: string, w = 9) => dim(fit(text, w));
        // The meter follows the card width (narrow on 80 columns, where the first row has four cards).
        const invInner = Math.max(0, (cards.get("inventory")?.width ?? 0) - 4);
        const invWidth = invInner ? Math.max(8, Math.min(34, invInner - 2 - `${done}/${counts.markable}`.length)) : 34;
        const [invOn, invOff] = meter(theme, done, counts.markable, invWidth, theme.ok);
        const [cpuOn, cpuOff] = meter(theme, l.cpu, 100, 14);
        const [memOn, memOff] = meter(theme, memPct, 100, 14);
        const [dskOn, dskOff] = meter(theme, rootDisk?.percent ?? 0, 100, 14);
        const netNow = l.net.reduce((acc, n) => ({ rx: acc.rx + n.rxPerSec, tx: acc.tx + n.txPerSec }), { rx: 0, tx: 0 });

        const virtualRunning = virtualItems?.filter((item) => item.state === "running").length ?? 0;
        const [vmOn, vmOff] = meter(theme, virtualRunning, virtualItems?.length ?? 0, 14, theme.ok);
        const body: Record<string, Array<StyledText | string>> = {
          ...(virtual ? { [virtual]: [
            t`${bold(strong(tr(virtual === "wsl" ? "vm.host.wsl" : "vm.host.qemu")))}`,
            "",
            ...(virtualItems ? virtualItems.length ? [
              t`${vmOn}${vmOff}  ${bold(strong(`${virtualRunning}/${virtualItems.length}`))}`,
              t`${fg(theme.ok)(`● ${virtualRunning}`)} ${dim(tr("vm.home.running"))}  ${dim(`○ ${virtualItems.length - virtualRunning} ${tr("vm.home.stopped")}`)}`,
              "",
              ...virtualItems.slice(0, 5).map((item) => {
                const state = stateOf(item.state);
                return t`${fg(state.tone === "ok" ? theme.ok : state.tone === "warn" ? theme.warn : theme.textDim)(state.symbol)} ${dim(clean(item.name))}`;
              }),
            ] : [t`${dim(tr(virtual === "wsl" ? "vm.home.empty.wsl" : "vm.home.empty.qemu"))}`]
            : virtualError ? [t`${fg(theme.warn)(tr("vm.home.check"))}`, t`${dim(virtualError)}`] : [t`${dim(tr("vm.home.loading"))}`]),
          ] } : {}),
          inventory: [
            t`${invOn}${invOff}  ${bold(strong(`${done}/${counts.markable}`))}`,
            "",
            t`${fg(theme.ok)(`● ${String(counts.installed).padStart(3)}`)} ${dim(fit(tr("summary.installed"), 14))}${fg(theme.warn)(`↑ ${String(counts.outdated).padStart(3)}`)} ${dim(tr("summary.outdated"))}`,
            t`${fg(theme.accent)(`○ ${String(counts.available).padStart(3)}`)} ${dim(fit(tr("summary.available"), 14))}${fg(theme.error)(`✗ ${String(counts.failed).padStart(3)}`)} ${dim(tr("status.failed"))}`,
            "",
            ...categories.map((c) => {
              const cc = statusCounts(c.rows);
              const d = cc.installed + cc.outdated + cc.failed;
              const [on, off] = meter(theme, d, cc.markable, 14, theme.ok);
              return t`${fg(theme.accent)(icon(c.id))}  ${dim(fit(c.title, 22))}${on}${off} ${dim(`${d}/${cc.markable}`)}`;
            }),
          ],
          doctor: [
            t`${bold(fg(problems ? theme.error : theme.ok)(`✗ ${problems}`))} ${dim(tr("doctor.problems").toLowerCase())}    ${bold(fg(warnings ? theme.warn : theme.ok)(`! ${warnings}`))} ${dim(tr("doctor.warnings").toLowerCase())}`,
            "",
            initOk ? t`${fg(theme.ok)(`✓ init ${tr("overview.initDone")}`)}` : t`${fg(theme.warn)(`! init ${tr("overview.initPending")}`)}`,
            "",
            // Only the head of each finding (before the list of names): the module shows the rest.
            ...[...findings.filter((x) => x.level === "fail"), ...findings.filter((x) => x.level === "warn")].slice(0, 4).map((x) => t`${fg(x.level === "fail" ? theme.error : theme.warn)(x.level === "fail" ? "✗" : "!")} ${dim(findingText(x).split(/: |; /)[0]!)}`),
          ],
          machine: [
            t`${bold(strong(mi.hostname))}`,
            t`${dim(`${mi.cores} ${tr("mc.cores")} · ${formatDuration(l.uptimeSec)}`)}`,
            "",
            t`${lbl("CPU")}${cpuOn}${cpuOff} ${fg(usageColor(theme, l.cpu))(`${l.cpu}%`)}`,
            t`${lbl(tr("mc.ram"))}${memOn}${memOff} ${fg(usageColor(theme, memPct))(`${memPct}%`)}`,
            t`${lbl(tr("mc.disks"))}${dskOn}${dskOff} ${fg(usageColor(theme, rootDisk?.percent ?? 0))(`${rootDisk?.percent ?? 0}%`)}`,
            t`${lbl(tr("mc.load"))}${fg(usageColor(theme, loadPct))(l.load.map((x) => x.toFixed(2)).join("  "))}`,
            t`${lbl(tr("mc.network"))}${fg(theme.ok)(`↓ ${fit(rate(netNow.rx), 11)}`)}${fg(theme.accent)(`↑ ${rate(netNow.tx)}`)}`,
            "",
            t`${lbl(tr("mc.history"))}${fg(theme.accent)(sparkline(l.cpuHistory, 22))}`,
          ],
          tailscale: tailscale
            ? tailscale.state
              ? [
                  t`${fg(tailscale.ok ? theme.ok : theme.warn)(`● ${tailscale.state}`)}`,
                  t`${bold(strong(tailscaleIp))}`,
                  t`${dim(tailnetLine)}`,
                  "",
                  t`${bold(strong(`${tailscale.online}/${tailscale.total}`))} ${dim("online")}`,
                  ...tailscaleOnline.slice(0, 5).map((n) => t`${fg(theme.ok)("●")} ${dim(n)}`),
                ]
              : [t`${dim(tr("ts.notInstalled"))}`]
            : [t`${dim(tr("ts.loading"))}`],
          user: [
            t`${bold(strong(userName(config)))}`,
            pending ? t`${fg(theme.warn)(tr("user.pending", { n: pending }))}` : t`${fg(theme.ok)(`✓ ${tr("user.allGood")}`)}`,
            t`${dim(checklist[1]?.ok ? tr("home.sudoOk") : tr("home.sudoPassword"))}`,
            "",
            ...checklist.filter((e) => !e.ok).slice(0, 5).map((e) => t`${fg(theme.warn)("!")} ${dim(checklistText(e.label))}`),
          ],
          logs: files[0]
            ? [
                t`${bold(strong(runLabel(files[0])))}`,
                t`${fg(theme.ok)(`✓ ${lastEvents.length - failed}`)}  ${fg(failed ? theme.error : theme.textDim)(`✗ ${failed}`)}`,
                "",
                // One mark per run, oldest to newest: green without failures, red with any.
                new StyledText(history.flatMap((bad, i) => [...(i ? [fg(theme.border)(" ")] : []), fg(bad ? theme.error : theme.ok)(bad ? "▮" : "▮")]) as never),
                t`${dim(tr("home.runsHistory", { n: history.length, bad: history.filter(Boolean).length }))}`,
                "",
                ...files.slice(1, 6).map((x) => t`${dim(runLabel(x))}`),
              ]
            : [t`${dim(tr("logs.empty"))}`, "", t`${dim(tr(manifest.edition === "wsl" ? "logs.emptyHintWsl" : "logs.emptyHint"))}`],
          about: [
            t`${bold(strong(`v${manifest.version}`))}  ${dim(manifest.edition)}`,
            update === undefined
              ? t`${dim(tr("home.updateChecking"))}`
              : update.updateAvailable
                ? t`${fg(theme.warn)(`↑ v${manifest.version} → v${update.latest ?? "?"} · ${tr("upd.upgradeNow")}`)}`
                : update.source === "offline"
                  ? t`${dim(tr("home.updateOffline"))}`
                  : t`${fg(theme.ok)(`✓ ${tr("home.updateCurrent")}`)}`,
            ...(counts.outdated ? [t`${fg(theme.warn)(`↑ ${tr("home.itemsOutdated", { n: counts.outdated })}`)}`] : []),
            "",
            t`${dim(detected.name)}`,
            t`${dim(`${detected.arch} · ${detected.variant ?? ""}`)}`,
            t`${dim(tuiLanguage() === "pt-BR" ? "português · PT" : "English · EN")}`,
          ],
          // Service card: a pointer only; the module reads the state through the service commands when it opens.
          service: numberOf("service") ? [t`${dim(tr("svc.home.open"))}`] : [],
          // Proxmox card (spec 0090): running guests over the total and the state of each server.
          proxmox: (() => {
            if (proxmoxError) return [t`${fg(theme.warn)(tr("px.home.failed"))}`];
            if (!proxmoxViews) return [t`${dim(tr("px.home.loading"))}`];
            if (!proxmoxViews.length) return [t`${dim(tr("px.home.empty"))}`];
            const n = totalsOf(proxmoxViews);
            const [on, total] = [n.vmsOn + n.lxcsOn, n.vms + n.lxcs];
            const [full, rest] = meter(theme, on, total, 8, theme.ok);
            const failedFirst = [...proxmoxViews].sort((a, b) => Number(Boolean(b.failure)) - Number(Boolean(a.failure)));
            return [
              ...(total ? [t`${full}${rest}  ${bold(strong(`${on}/${total}`))} ${dim(tr("px.state.running"))}`] : []),
              ...failedFirst.slice(0, 4).map((view) => {
                const state = connectionState(view);
                const busiest = Math.max(-1, ...view.nodes.map((node) => percentOf(node.memUsedBytes, node.memTotalBytes) ?? -1));
                const extra = view.failure ? failureText(view.failure).cause : [view.connection.version ?? "", busiest < 0 ? "" : `RAM ${busiest}%`].filter(Boolean).join(" · ");
                return t`${fg(view.failure ? theme.error : theme.ok)(state.symbol)} ${strong(view.connection.name)}${dim(extra ? ` · ${extra}` : "")}`;
              }),
            ];
          })(),
          // Ansible card (spec 0109): the projects of this machine and the state of their keys, the ones with a problem first.
          ansible: (() => {
            if (ansibleError) return [t`${fg(theme.warn)(tr("ans.t.home.failed"))}`];
            if (!ansibleViews) return [t`${dim(tr("ans.t.reading"))}`];
            if (!ansibleViews.length) return [t`${dim(tr("ans.t.home.empty"))}`];
            const states = ansibleViews.map((view) => ({ name: view.project.name, ...projectState(view) }));
            return [
              ...states.sort((a, b) => Number(a.tone === "ok") - Number(b.tone === "ok")).slice(0, 4).map((one) => t`${fg(theme[one.tone as "ok" | "warn" | "error"])(one.symbol)} ${strong(one.name)}${dim(` · ${one.word}`)}`),
              t`${dim(states.length === 1 ? tr("ans.t.home.one") : tr("ans.t.home.many", { n: states.length }))}`,
            ];
          })(),
          // Machines card (spec 0118): the saved list only, read again every few seconds; the Home never opens SSH.
          machines: (() => {
            if (!numberOf("machines")) return [];
            if (!machinesCache || Date.now() - machinesCache.at > 5000) machinesCache = { at: Date.now(), summary: machinesHomeSummary() };
            const m = machinesCache.summary;
            if (!m) return [t`${fg(theme.warn)(tr("mq.home.failed"))}`];
            if (!m.total) return [t`${dim(tr("mq.home.empty"))}`];
            return [
              t`${fg(m.up === m.total ? theme.ok : theme.warn)("●")} ${strong(`${m.up}/${m.total}`)}${dim(` ${tr("mq.home.up")}`)}`,
              ...(m.noIdentity ? [t`${fg(theme.warn)("○")} ${dim(tr("mq.home.noIdentity", { n: m.noIdentity }))}`] : []),
            ];
          })(),
          // Docker card: the access switch and the last counts the module read; the Home never opens the socket.
          docker: (() => {
            if (!numberOf("docker")) return [];
            const d = dockerSummary();
            if (!d.access) return [t`${fg(theme.warn)(`! ${tr("dk.off")}`)}`];
            if (!d.counts) return [t`${dim(tr("dk.home.open"))}`];
            return [
              t`${bold(strong(String(d.counts.containers)))} ${dim(tr("dk.containers").toLowerCase())}  ${fg(theme.ok)(`● ${d.running ?? 0} ${tr("dk.home.running")}`)}`,
              t`${dim(`${d.counts.volumes} ${tr("dk.volumes").toLowerCase()} · ${d.counts.images} ${tr("dk.images").toLowerCase()}`)}`,
            ];
          })(),
        };
        for (const cells of grid) {
          for (const cell of cells) {
            const card = cards.get(cell.id)!;
            const selected = grid[row]![col]!.id === cell.id;
            card.title = cardTitle(icon(cell.id) || icon("bundles"), keyOf(cell.id), titleOf(cell.id), card.width);
            // The selected card stands out with a lighter surface, not only the border.
            card.backgroundColor = selected ? theme.surfaceHigh : theme.surface;
            card.borderColor = selected ? theme.borderActive : theme.border;
            card.titleColor = selected ? theme.accent : theme.textDim;
            bodies.get(cell.id)!(body[cell.id] ?? []);
          }
        }
      };

      refresh = paint;
      const isCurrent = () => refresh === paint && !renderer.isDestroyed;
      // Titles and the inventory meter depend on the card widths, known only after the first layout.
      let resized = false;
      for (const card of cards.values()) {
        card.onSizeChange = () => {
          if (resized) return;
          resized = true;
          queueMicrotask(() => {
            resized = false;
            if (isCurrent()) paint();
          });
        };
      }

      // Update status for the About card: cache first, a short network check otherwise.
      void checkForUpdate(manifest.version, updateChannel(manifest.version)).then((u) => {
        if (!isCurrent()) return;
        update = u;
        paint();
      });

      pollVirtual = () => {
        if (!virtual || readingVirtual) return;
        readingVirtual = true;
        void listVirtual(virtual).then((items) => {
          virtualError = "";
          virtualItems = items;
        }, (err: unknown) => {
          virtualItems = undefined;
          virtualError = err instanceof Error ? clean(err.message.split("\n")[0]!).slice(0, 80) : "";
        }).finally(() => {
          readingVirtual = false;
          if (isCurrent()) paint();
        });
      };
      pollProxmox = () => {
        if (!numberOf("proxmox") || readingProxmox) return;
        readingProxmox = true;
        void readViews().then((views) => {
          proxmoxError = false;
          proxmoxViews = views;
        }, () => {
          proxmoxError = true;
        }).finally(() => {
          readingProxmox = false;
          if (isCurrent()) paint();
        });
      };
      readAnsible = () => {
        if (!numberOf("ansible")) return;
        // After the first frame, since it opens the encrypted files to say if each key works.
        void Bun.sleep(0).then(() => {
          if (!isCurrent()) return;
          try {
            ansibleViews = readProjects();
            ansibleError = false;
          } catch {
            ansibleError = true;
          }
          paint();
        });
      };
      pollTailscale = () =>
        void collect().then((s) => {
          if (!isCurrent()) return;
          tailscale = tailscaleSummary(s);
          tailnetLine = s.tailnet?.name ?? "";
          tailscaleIp = s.self?.ips[0] ?? "";
          tailscaleOnline = s.peers.filter((p) => p.online).map((p) => p.name);
          paint();
        });
      paint(true);
      pollTailscale();
      return root;
    },
    onEnter: () => {
      refresh(true);
      pollVirtual();
      pollProxmox();
      readAnsible();
      // Live cards: machine every 2 s, Tailscale, the virtual machines and Proxmox every 15 s, while the Home is shown.
      if (fast) clearInterval(fast);
      if (slow) clearInterval(slow);
      sampler = new LiveSampler();
      fast = setInterval(() => {
        live = sampler.tick(5);
        refresh();
      }, 2000);
      slow = setInterval(() => {
        pollTailscale();
        pollVirtual();
        pollProxmox();
      }, 15_000);
      fast.unref?.();
      slow.unref?.();
    },
    onLeave: () => {
      if (fast) clearInterval(fast);
      if (slow) clearInterval(slow);
      fast = undefined;
      slow = undefined;
    },
    onKey: (name) => {
      if (name === "u") {
        refresh(true);
        pollVirtual();
        pollProxmox();
        readAnsible();
        return true;
      }
      if (["left", "right", "up", "down", "h", "j", "k", "l"].includes(name)) {
        [row, col] = moveInBento(row, col, name, grid);
        refresh();
        return true;
      }
      if ((name === "return" || name === "enter" || name === "space" || name === " ") && context) {
        context.open(grid[row]![col]!.id);
        return true;
      }
      return false;
    },
  };
}

