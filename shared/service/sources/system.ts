/**
 * System source of the service collector (spec 0029, FR-007).
 *
 * Reads CPU, load, memory, swap, uptime, the real mount points and the
 * network interfaces, reusing the parsers of the Machine module
 * (`parseNetDev`, `parseDiskstats`, `cpuSample`, `cpuUsage`, `parseMeminfo`).
 * Rates come from the counters of the previous read, taken when the source
 * is created, so the first cycle already has rates. Every file read, statfs
 * call, CPU list and clock is injectable for tests.
 */
import os from "node:os";
import { readFileSync, statfsSync } from "node:fs";
import { parseDiskstats, parseNetDev } from "../../system/live.ts";
import { cpuSample, cpuUsage, parseMeminfo, type CpuSample } from "../../system/info.ts";
import type { CycleData } from "../types.ts";

/** File systems that hold data; pseudo, network and container file systems are left out. */
export const REAL_FS_TYPES = new Set(["ext2", "ext3", "ext4", "xfs", "btrfs", "zfs", "f2fs", "vfat", "exfat", "ntfs", "ntfs3", "reiserfs", "jfs", "bcachefs"]);

/** Mount points under these paths belong to containers or snaps and are left out. */
const HIDDEN_MOUNTS = /^\/(proc|sys|dev|run|snap|var\/lib\/(docker|containers|kubelet))(\/|$)/;

export interface Mount {
  mount: string;
  device: string;
  fsType: string;
  majorMinor: string;
}

const unescape = (text: string) => text.replace(/\\([0-7]{3})/g, (_, oct: string) => String.fromCharCode(Number.parseInt(oct, 8)));

/**
 * /proc/self/mountinfo → real mount points, one per device (the first, so a
 * bind mount or a second subvolume of the same file system is not counted
 * twice).
 */
export function parseMountinfo(text: string): Mount[] {
  const seen = new Set<string>();
  const out: Mount[] = [];
  for (const line of text.split("\n")) {
    const sep = line.indexOf(" - ");
    if (sep < 0) continue;
    const left = line.slice(0, sep).split(" ");
    const right = line.slice(sep + 3).split(" ");
    const majorMinor = left[2] ?? "";
    const mount = unescape(left[4] ?? "");
    const fsType = right[0] ?? "";
    const device = unescape(right[1] ?? "");
    if (!REAL_FS_TYPES.has(fsType) || !mount || HIDDEN_MOUNTS.test(mount)) continue;
    if (seen.has(majorMinor)) continue;
    seen.add(majorMinor);
    out.push({ mount, device, fsType, majorMinor });
  }
  return out;
}

/** Whole disk of a partition device, as `parseDiskstats` names it: /dev/sda1 → sda, /dev/nvme0n1p2 → nvme0n1. */
export function diskOf(device: string): string | undefined {
  const name = device.replace(/^\/dev\//, "");
  const m = name.match(/^(nvme\d+n\d+|mmcblk\d+)(p\d+)?$/) ?? name.match(/^((?:sd|vd|xvd)[a-z]+)\d*$/);
  return m?.[1];
}

export interface StatfsResult {
  size: number;
  used: number;
  avail: number;
}

function realStatfs(path: string): StatfsResult {
  const s = statfsSync(path);
  const size = s.blocks * s.bsize;
  return { size, used: (s.blocks - s.bfree) * s.bsize, avail: s.bavail * s.bsize };
}

export interface SystemSourceDeps {
  readFile?: (path: string) => string;
  statfs?: (path: string) => StatfsResult;
  cpus?: () => os.CpuInfo[];
  /** Clock in milliseconds. */
  now?: () => number;
}

/** What one read returns: the parts of a cycle that come from the system. */
export type SystemReading = Pick<CycleData, "system" | "disks" | "net">;

/** Something that reads the system; the collector takes any implementation. */
export interface SystemReader {
  read(): SystemReading;
}

interface Counters {
  at: number;
  cpu: CpuSample;
  net: Record<string, { rx: number; tx: number }>;
  disk: Record<string, { read: number; write: number }>;
}

/** Linux reader of /proc and statfs, with rates between reads. */
export class SystemSource implements SystemReader {
  private readonly readFile: (path: string) => string;
  private readonly statfs: (path: string) => StatfsResult;
  private readonly cpus: () => os.CpuInfo[];
  private readonly now: () => number;
  private previous: Counters;

  constructor(deps: SystemSourceDeps = {}) {
    this.readFile = deps.readFile ?? ((path) => readFileSync(path, "utf8"));
    this.statfs = deps.statfs ?? realStatfs;
    this.cpus = deps.cpus ?? (() => os.cpus());
    this.now = deps.now ?? Date.now;
    this.previous = this.counters();
  }

  private optional(path: string): string {
    try {
      return this.readFile(path);
    } catch {
      return "";
    }
  }

  private counters(): Counters {
    return {
      at: this.now(),
      cpu: cpuSample(this.cpus()),
      net: parseNetDev(this.optional("/proc/net/dev")),
      disk: parseDiskstats(this.optional("/proc/diskstats")),
    };
  }

  /**
   * Reads the system once.
   *
   * @throws when /proc/meminfo cannot be read, which marks the source as unavailable
   */
  read(): SystemReading {
    const meminfo = parseMeminfo(this.readFile("/proc/meminfo"));
    const before = this.previous;
    const after = this.counters();
    this.previous = after;
    const seconds = Math.max(0.001, (after.at - before.at) / 1000);
    const per = (now: number, then: number | undefined) => (then === undefined || now < then ? 0 : (now - then) / seconds);

    const load = this.optional("/proc/loadavg").trim().split(/\s+/).map(Number);
    const uptime = Number(this.optional("/proc/uptime").split(/\s+/)[0]) || os.uptime();
    const memTotal = meminfo.MemTotal ?? 0;
    const memAvailable = meminfo.MemAvailable ?? meminfo.MemFree ?? 0;
    const swapTotal = meminfo.SwapTotal ?? 0;

    const disks = parseMountinfo(this.optional("/proc/self/mountinfo")).flatMap((m) => {
      let space: StatfsResult;
      try {
        space = this.statfs(m.mount);
      } catch {
        return [];
      }
      const disk = diskOf(m.device);
      const now = disk ? after.disk[disk] : undefined;
      const then = disk ? before.disk[disk] : undefined;
      return [{
        mount: m.mount,
        device: m.device,
        fs_type: m.fsType,
        size_bytes: space.size,
        used_bytes: space.used,
        avail_bytes: space.avail,
        read_bps: now ? per(now.read * 512, then && then.read * 512) : 0,
        write_bps: now ? per(now.write * 512, then && then.write * 512) : 0,
      }];
    });

    const net = Object.entries(after.net).map(([iface, counters]) => ({
      iface,
      rx_bps: per(counters.rx, before.net[iface]?.rx),
      tx_bps: per(counters.tx, before.net[iface]?.tx),
      rx_total: counters.rx,
      tx_total: counters.tx,
    }));

    return {
      system: {
        cpu_pct: cpuUsage(before.cpu, after.cpu),
        load1: load[0] || 0,
        load5: load[1] || 0,
        load15: load[2] || 0,
        mem_used: Math.max(0, memTotal - memAvailable),
        mem_total: memTotal,
        swap_used: Math.max(0, swapTotal - (meminfo.SwapFree ?? 0)),
        swap_total: swapTotal,
        uptime_sec: Math.floor(uptime),
      },
      disks,
      net,
    };
  }
}
