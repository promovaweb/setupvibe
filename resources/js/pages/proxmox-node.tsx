/**
 * Mockup Inertia page for one node of Proxmox (specs 0106 and 0107).
 * The mockup shell answers every read and plan of the node from the page props.
 * `?tab=history`, `services`, `updates`, `network`, `certificates`, `log` and `tasks` open each part, and `?through=1`
 * shows the node the connection goes through, in a cluster that loses the quorum without it.
 */
import { useEffect } from "react";
import { usePage } from "@inertiajs/react";
import { useLocation } from "wouter";
import { NodePage } from "../../../web/src/modules/proxmox/NodePage.tsx";
import { NODE_TABS } from "../../../web/src/modules/proxmox/node.ts";
import { MockupScreen, setMockupNode } from "../lib/mockup-shell.tsx";
import type { ProxmoxNodeSample } from "../../../web/tests/modules/fixtures.ts";

const asked = (name: string) => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).get(name);

/** The router of the mockup starts without a query: the tab of the address is opened once. */
function OpenTab() {
  const [path, navigate] = useLocation();
  useEffect(() => {
    const tab = NODE_TABS.find((name) => name === asked("tab"));
    if (tab && tab !== "summary") navigate(`${path}?tab=${tab}`, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export default function MockupProxmoxNodePage() {
  const { node, through } = usePage().props as unknown as { node: ProxmoxNodeSample | null; through: ProxmoxNodeSample | null };
  setMockupNode(asked("through") ? through : node);
  return (
    <MockupScreen>
      <OpenTab />
      <NodePage connection="casa" node="pve1" />
    </MockupScreen>
  );
}
