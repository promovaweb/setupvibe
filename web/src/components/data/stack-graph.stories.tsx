/** Storybook stories for StackGraph (spec 0089, T027). */
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import type { DockerStackGraphEdge, DockerStackGraphNode } from "../../lib/types.ts";
import { StackGraph } from "./stack-graph.tsx";

const SINGLE_SERVICE_NODES: DockerStackGraphNode[] = [
  {
    id: "service:redis",
    kind: "service",
    label: "redis",
    image: "redis:7-alpine",
    mode: "replicated",
    replicas: { running: 1, desired: 1 },
    state: "running",
    status: "ok",
  },
  { id: "port:6379:6379/tcp", kind: "port", label: "6379:6379/tcp" },
  { id: "network:network_swarm_public", kind: "network", label: "network_swarm_public", external: true },
  { id: "volume:redis_data", kind: "volume", label: "redis_data", external: true },
];

const SINGLE_SERVICE_EDGES: DockerStackGraphEdge[] = [
  { from: "service:redis", to: "port:6379:6379/tcp", kind: "port" },
  { from: "service:redis", to: "network:network_swarm_public", kind: "network" },
  { from: "service:redis", to: "volume:redis_data", kind: "volume", target: "/data" },
];

const MULTI_SERVICE_NODES: DockerStackGraphNode[] = [
  {
    id: "service:editor",
    kind: "service",
    label: "editor",
    image: "n8nio/n8n:1.80.0",
    mode: "replicated",
    replicas: { running: 1, desired: 1 },
    state: "running",
    status: "diferente",
    diff: { fileImage: "n8nio/n8n:1.81.0", swarmImage: "n8nio/n8n:1.80.0" },
  },
  {
    id: "service:worker",
    kind: "service",
    label: "worker",
    image: "n8nio/n8n:1.80.0",
    mode: "replicated",
    replicas: { running: 2, desired: 2 },
    state: "running",
    status: "ok",
  },
  {
    id: "service:webhooks",
    kind: "service",
    label: "webhooks",
    image: "n8nio/n8n:1.81.0",
    mode: "replicated",
    replicas: { running: 0, desired: 1 },
    state: "stopped",
    status: "so-no-arquivo",
  },
  {
    id: "service:cron",
    kind: "service",
    label: "cron",
    image: "n8nio/n8n:1.79.0",
    mode: "replicated",
    replicas: { running: 1, desired: 1 },
    state: "running",
    status: "so-no-swarm",
  },
  { id: "port:5678:5678/tcp", kind: "port", label: "5678:5678/tcp" },
  { id: "network:network_swarm_public", kind: "network", label: "network_swarm_public", external: true },
  { id: "volume:n8n_data", kind: "volume", label: "n8n_data", external: false },
  { id: "secret:n8n_key", kind: "secret", label: "n8n_key", external: true },
  { id: "config:n8n_cfg", kind: "config", label: "n8n_cfg", external: false },
];

const MULTI_SERVICE_EDGES: DockerStackGraphEdge[] = [
  { from: "service:editor", to: "port:5678:5678/tcp", kind: "port" },
  { from: "service:editor", to: "network:network_swarm_public", kind: "network" },
  { from: "service:worker", to: "network:network_swarm_public", kind: "network" },
  { from: "service:webhooks", to: "network:network_swarm_public", kind: "network" },
  { from: "service:editor", to: "volume:n8n_data", kind: "volume", target: "/home/node/.n8n" },
  { from: "service:editor", to: "secret:n8n_key", kind: "secret" },
  { from: "service:worker", to: "config:n8n_cfg", kind: "config" },
];

const meta: Meta<typeof StackGraph> = {
  title: "Data/StackGraph",
  component: StackGraph,
};

export default meta;
type Story = StoryObj<typeof StackGraph>;

function InteractiveGraph({
  nodes,
  edges,
  initialSelected,
}: {
  nodes: DockerStackGraphNode[];
  edges: DockerStackGraphEdge[];
  initialSelected?: string;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(initialSelected ?? null);
  return (
    <StackGraph
      nodes={nodes}
      edges={edges}
      selectedId={selectedId}
      onSelectNode={(node) => setSelectedId(node.id)}
      ariaLabel="Mapa da stack"
    />
  );
}

export const Default: Story = {
  render: () => <InteractiveGraph nodes={SINGLE_SERVICE_NODES} edges={SINGLE_SERVICE_EDGES} initialSelected="service:redis" />,
};

export const MultiServiceWithDiffs: Story = {
  render: () => <InteractiveGraph nodes={MULTI_SERVICE_NODES} edges={MULTI_SERVICE_EDGES} initialSelected="service:editor" />,
};

export const Empty: Story = {
  render: () => <StackGraph nodes={[]} edges={[]} ariaLabel="Mapa vazio" />,
};
