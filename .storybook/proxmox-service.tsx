/**
 * What the stories of the detail pages of Proxmox share (spec 0111): the reads of
 * the module in memory, from the samples of the tests, and the route that gives
 * the page its parameters. The rest goes to the service of the shared decorator.
 * No story reaches the network.
 */
import { useState, type ReactNode } from "react";
import type { Decorator } from "@storybook/react";
import { Route, Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { withMockService } from "./decorators.tsx";
import {
  proxmox, proxmoxAccess, proxmoxAccessRead, proxmoxBackups, proxmoxCluster, proxmoxClusterRead, proxmoxClusterSample, proxmoxDisksRead, proxmoxDisksSample, proxmoxEffective,
  proxmoxFirewall, proxmoxFirewallRead, proxmoxJob, proxmoxJobs, proxmoxStorage, proxmoxStorages, PVE_DISKS_ROUTE, type ProxmoxDisksSample,
} from "../web/tests/modules/fixtures.ts";

export interface ProxmoxStory {
  /** Route of the page, as in the application (`/proxmox/:connection/jobs/:job`). */
  route: string;
  /** Address of the page. */
  at: string;
  disks?: ProxmoxDisksSample;
}

function read({ disks = proxmoxDisksSample() }: ProxmoxStory, url: URL): unknown {
  const { pathname, searchParams } = url;
  if (pathname === "/api/v1/proxmox") return proxmox(proxmoxCluster());
  const ofDisks = pathname.match(PVE_DISKS_ROUTE);
  if (ofDisks) return proxmoxDisksRead(disks, ofDisks[2]!, searchParams, "casa");
  const parts = pathname.match(/^\/api\/v1\/proxmox\/casa\/(.+)$/)?.[1]?.split("/").map(decodeURIComponent);
  if (!parts) return undefined;
  const [area, first = "", second] = parts;
  switch (area) {
    case "access":
      return first === "permissions" ? proxmoxEffective(proxmoxAccess(), searchParams.get("subject") ?? "", searchParams.get("path")) : proxmoxAccessRead(proxmoxAccess(), first, second);
    case "firewall":
      return proxmoxFirewallRead(proxmoxFirewall(), first, second, searchParams, "casa");
    case "cluster":
    case "ha":
      return proxmoxClusterRead(proxmoxClusterSample(), `${area}/${first}`, "casa");
    case "storages": {
      const data = proxmoxStorages();
      const row = data.storages.find((entry) => entry.name === first);
      return first ? row && proxmoxStorage(row) : data;
    }
    case "backups":
      return proxmoxBackups();
    case "backup-jobs": {
      const data = proxmoxJobs();
      const job = data.jobs.find((entry) => entry.id === first);
      return first ? job && proxmoxJob(job) : data;
    }
    default:
      return undefined;
  }
}

function install(story: ProxmoxStory): void {
  // The shared decorator already put its own service there, and takes both away when the story ends.
  const before = globalThis.fetch;
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const data = (init?.method ?? "GET").toUpperCase() === "GET" ? read(story, new URL(raw, "http://story.local")) : undefined;
    return data === undefined ? before(input as RequestInfo, init) : Promise.resolve(new Response(JSON.stringify({ ok: true, data }), { headers: { "Content-Type": "application/json" } }));
  }) as typeof fetch;
}

function Service({ story, children }: { story: ProxmoxStory; children: ReactNode }) {
  useState(() => install(story));
  const [{ hook }] = useState(() => memoryLocation({ path: story.at }));
  return (
    <Router hook={hook}>
      <Route path={story.route}>
        <div className="flex flex-col gap-gutter">{children}</div>
      </Route>
    </Router>
  );
}

/** The decorators of a story of a detail page of Proxmox, at its address. */
export function inProxmox(story: ProxmoxStory): Decorator[] {
  return [
    (Story) => (
      <Service story={story}>
        <Story />
      </Service>
    ),
    withMockService({ edition: "server" }),
  ];
}
