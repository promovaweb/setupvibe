/** Storybook stories for ClusterDialog (spec 0103). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster, proxmoxClusterAlone, proxmoxClusterAnswer, proxmoxClusterRead, proxmoxClusterSample, PVE_FINGERPRINT } from "../../../tests/modules/fixtures.ts";
import { createRequest, joinRequest, type ClusterPlan, type ReadCluster } from "../../modules/proxmox/cluster.ts";
import { ClusterDialog, CreateBody, JoinBody } from "../../modules/proxmox/ClusterDialog.tsx";
import { RootCommand, TypedName } from "../../modules/proxmox/ClusterOperation.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxClusterSample();
const read = (async (connection, resource) => proxmoxClusterRead(sample, resource, connection)) as ReadCluster;
const close = () => undefined;
const planOf = (request: ReturnType<typeof joinRequest>) => proxmoxClusterAnswer(proxmoxClusterAlone(), request.command, request.args, request.options).plan as ClusterPlan;

const meta: Meta<typeof ClusterDialog> = {
  title: "Proxmox/ClusterDialog",
  component: ClusterDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", ask: { action: "resource", taken: [100, 101, 102] }, places: proxmoxCluster(), read, onClose: close },
};

export default meta;
type Story = StoryObj<typeof ClusterDialog>;

/** A machine goes into the high availability. */
export const Default: Story = {};

export const EditResource: Story = { args: { ask: { action: "resource", row: sample.resources[0]! } } };

export const Relocate: Story = { args: { ask: { action: "move", move: "relocate", row: sample.resources[0]! } } };

export const EditGroup: Story = { args: { ask: { action: "group", row: { ...sample.groups![0]!, usedBy: ["vm:100"] } } } };

export const Options: Story = { args: { ask: { action: "options", options: sample.options.options } } };

export const CreateCluster: Story = { args: { ask: { action: "create" } } };

/** On a local connection the name is typed again before the button turns on. */
export const CreatePlan: Story = {
  render: () => {
    const request = createRequest("casa", "loja", "10.10.0.11");
    return (
      <StorageOperationView title="Criar cluster" phase="plan" command={request} gate={{ ready: false, field: <TypedName name="loja" value="" onChange={close} /> }} onClose={close}>
        <CreateBody plan={planOf(request)} />
      </StorageOperationView>
    );
  },
};

export const JoinForm: Story = { args: { ask: { action: "join" } } };

/** The guide to join: what to run on the node, and nothing to send. */
export const JoinGuide: Story = {
  render: () => {
    const request = joinRequest("casa", "10.10.0.21", PVE_FINGERPRINT, "");
    const plan = planOf(request);
    return (
      <StorageOperationView title="Entrar num cluster" phase="guide" command={request} onClose={close}>
        <JoinBody plan={plan} />
        <RootCommand plan={plan} reason="A entrada é feita no terminal do nó: o pvecm add pede a credencial do outro nó, que o SetupVibe não recebe." />
      </StorageOperationView>
    );
  },
};

export const JoinData: Story = { args: { ask: { action: "joinData" } } };
