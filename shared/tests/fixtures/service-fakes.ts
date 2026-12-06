/**
 * Fakes for the service tests (spec 0029): a manual clock, a Docker Engine
 * served on a temporary Unix socket and fake /proc and statfs sources.
 */
import type { Server } from "bun";

/** Clock moved by hand: timers fire in order of their due time. */
export class FakeClock {
  private current: number;
  private seq = 0;
  private timers = new Map<number, { due: number; fn: () => unknown }>();

  constructor(start: number) {
    this.current = start;
  }

  now = (): number => this.current;

  setTimeout = (fn: () => unknown, ms: number): number => {
    const id = ++this.seq;
    this.timers.set(id, { due: this.current + Math.max(0, ms), fn });
    return id;
  };

  clearTimeout = (handle: unknown): void => {
    this.timers.delete(handle as number);
  };

  /** Promise resolved after `ms` of fake time, rejected when `signal` aborts. */
  sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      const id = this.setTimeout(resolve, ms);
      signal?.addEventListener("abort", () => {
        this.clearTimeout(id);
        reject(signal.reason ?? new Error("aborted"));
      }, { once: true });
    });
  }

  /**
   * Moves the clock forward, firing each due timer. A timer callback that
   * returns a promise is awaited, capped at 250 ms of real time so work that
   * waits on a later fake timer does not hold the clock.
   */
  async advance(ms: number): Promise<void> {
    const target = this.current + ms;
    for (;;) {
      let next: [number, { due: number; fn: () => unknown }] | undefined;
      for (const entry of this.timers) if (entry[1].due <= target && (!next || entry[1].due < next[1].due)) next = entry;
      if (!next) break;
      this.timers.delete(next[0]);
      this.current = next[1].due;
      const result = next[1].fn();
      if (result && typeof (result as Promise<unknown>).then === "function") {
        await Promise.race([(result as Promise<unknown>).catch(() => {}), Bun.sleep(250)]);
      }
      await Bun.sleep(0);
    }
    this.current = target;
  }
}

export interface FakeContainer {
  id: string;
  name: string;
  image: string;
  state: "running" | "exited" | "paused";
}

export interface FakeEngineOptions {
  socket: string;
  apiVersion?: string;
  containers?: FakeContainer[];
  networks?: number;
  volumes?: Array<{ name: string; size: number }>;
  images?: Array<{ id: string; tag: string; size: number }>;
  buildCache?: number[];
  services?: number;
  swarm?: boolean;
}

/** Docker Engine API answered by Bun.serve on a Unix socket; counts the requests. */
export function startFakeEngine(options: FakeEngineOptions): { socket: string; calls: string[]; stop: () => void; server: Server<undefined> } {
  const calls: string[] = [];
  const containers = options.containers ?? [];
  const volumes = options.volumes ?? [];
  const images = options.images ?? [];
  const json = (data: unknown) => Response.json(data);
  const server = Bun.serve({
    unix: options.socket,
    fetch(req) {
      const url = new URL(req.url);
      const path = url.pathname.replace(/^\/v\d+\.\d+/, "");
      calls.push(`${path}${url.search}`);
      if (path === "/version") return json({ ApiVersion: options.apiVersion ?? "1.45", Version: "27.0.0" });
      if (path === "/info") {
        return json({
          Containers: containers.length,
          ContainersRunning: containers.filter((c) => c.state === "running").length,
          ContainersPaused: containers.filter((c) => c.state === "paused").length,
          ContainersStopped: containers.filter((c) => c.state === "exited").length,
          Images: images.length,
          Swarm: { LocalNodeState: options.swarm ? "active" : "inactive", ControlAvailable: Boolean(options.swarm) },
        });
      }
      if (path === "/containers/json") return json(containers.map((c) => ({ Id: c.id, Names: [`/${c.name}`], Image: c.image, State: c.state })));
      const stats = path.match(/^\/containers\/([^/]+)\/stats$/);
      if (stats) {
        return json({
          read: new Date().toISOString(),
          cpu_stats: { cpu_usage: { total_usage: 400_000_000 }, system_cpu_usage: 20_000_000_000, online_cpus: 4 },
          precpu_stats: { cpu_usage: { total_usage: 300_000_000 }, system_cpu_usage: 19_000_000_000, online_cpus: 4 },
          memory_stats: { usage: 64 * 1024 * 1024, limit: 1024 * 1024 * 1024, stats: { inactive_file: 4 * 1024 * 1024 } },
          networks: { eth0: { rx_bytes: 1000, tx_bytes: 2000 } },
          blkio_stats: { io_service_bytes_recursive: [{ op: "read", value: 4096 }, { op: "write", value: 8192 }] },
        });
      }
      if (path === "/networks") return json(Array.from({ length: options.networks ?? 0 }, (_, i) => ({ Id: `net${i}`, Name: `net${i}` })));
      if (path === "/volumes") return json({ Volumes: volumes.map((v) => ({ Name: v.name })) });
      if (path === "/images/json") return json(images.map((i) => ({ Id: i.id, RepoTags: [i.tag], Size: i.size })));
      if (path === "/services") return json(Array.from({ length: options.services ?? 0 }, (_, i) => ({ ID: `svc${i}` })));
      if (path === "/system/df") {
        return json({
          Volumes: volumes.map((v) => ({ Name: v.name, UsageData: { Size: v.size } })),
          Images: images.map((i) => ({ Id: i.id, RepoTags: [i.tag], Size: i.size })),
          BuildCache: (options.buildCache ?? []).map((size, i) => ({ ID: `cache${i}`, Size: size })),
        });
      }
      return new Response("not found", { status: 404 });
    },
  });
  return { socket: options.socket, calls, server, stop: () => server.stop(true) };
}

/** Fake /proc files for the system source; counters grow with `step`. */
export function fakeProc(step: () => number): (path: string) => string {
  return (path) => {
    const n = step();
    switch (path) {
      case "/proc/meminfo":
        return "MemTotal:       8000000 kB\nMemFree:        1000000 kB\nMemAvailable:   5000000 kB\nSwapTotal:      2000000 kB\nSwapFree:       1500000 kB\n";
      case "/proc/loadavg":
        return "0.50 0.40 0.30 1/200 12345\n";
      case "/proc/uptime":
        return `${1000 + n * 60}.00 4000.00\n`;
      case "/proc/net/dev":
        return [
          "Inter-|   Receive                                                |  Transmit",
          " face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed",
          `    lo: ${n * 100} 1 0 0 0 0 0 0 ${n * 100} 1 0 0 0 0 0 0`,
          `  eth0: ${n * 60_000} 10 0 0 0 0 0 0 ${n * 30_000} 10 0 0 0 0 0 0`,
          ` wlan0: ${n * 6_000} 10 0 0 0 0 0 0 ${n * 3_000} 10 0 0 0 0 0 0`,
          `veth12ab: ${n * 1_000} 1 0 0 0 0 0 0 ${n * 1_000} 1 0 0 0 0 0 0`,
        ].join("\n");
      case "/proc/diskstats":
        return `   8       0 sda ${n} 0 ${n * 1200} 0 ${n} 0 ${n * 2400} 0 0 0 0\n   8       1 sda1 ${n} 0 ${n * 1200} 0 ${n} 0 ${n * 2400} 0 0 0 0\n`;
      case "/proc/self/mountinfo":
        return [
          "22 1 8:1 / / rw,relatime shared:1 - ext4 /dev/sda1 rw",
          "23 22 0:21 / /proc rw,nosuid shared:2 - proc proc rw",
          "24 22 0:22 / /run rw,nosuid shared:3 - tmpfs tmpfs rw",
          "25 22 8:2 / /srv rw,relatime shared:4 - xfs /dev/sda2 rw",
          "26 22 0:23 / /var/lib/docker/overlay2/x/merged rw - overlay overlay rw",
          "27 22 8:1 /home /home rw,relatime shared:5 - ext4 /dev/sda1 rw",
        ].join("\n");
      default:
        throw Object.assign(new Error(`ENOENT: ${path}`), { code: "ENOENT" });
    }
  };
}

/** statfs answer for the fake mounts. */
export function fakeStatfs(path: string): { size: number; used: number; avail: number } {
  return path === "/" ? { size: 100e9, used: 40e9, avail: 60e9 } : { size: 500e9, used: 100e9, avail: 400e9 };
}

/** Fake CPU counters: busy grows by 25% of each step. */
export function fakeCpus(step: () => number) {
  return () => {
    const n = step();
    return [0, 1].map(() => ({ model: "fake", speed: 1000, times: { user: n * 250, nice: 0, sys: 0, idle: n * 750, irq: 0 } }));
  };
}
