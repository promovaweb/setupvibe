/** Storybook stories for ClusterRemoveDialog (spec 0103). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxClusterAnswer, proxmoxClusterSample } from "../../../tests/modules/fixtures.ts";
import { groupRequest, nodeRemoveRequest, resourceRequest, type ClusterPlan } from "../../modules/proxmox/cluster.ts";
import { ResourceFacts } from "../../modules/proxmox/ClusterForms.tsx";
import { ClusterNotes, RootCommand, TypedName } from "../../modules/proxmox/ClusterOperation.tsx";
import { ClusterRemoveDialog, GroupInUse, NodeRemovalBody } from "../../modules/proxmox/ClusterRemoveDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxClusterSample();
const node = sample.cluster.nodes[2]!;
const request = nodeRemoveRequest("casa", node.name);
const plan = proxmoxClusterAnswer(sample, request.command, request.args, request.options).plan as ClusterPlan;
const close = () => undefined;

const meta: Meta<typeof ClusterRemoveDialog> = {
  title: "Proxmox/ClusterRemoveDialog",
  component: ClusterRemoveDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", removal: { kind: "node", row: node }, onClose: close },
};

export default meta;
type Story = StoryObj<typeof ClusterRemoveDialog>;

/** The plan to remove a node, which waits for its name. */
export const Default: Story = {
  render: () => (
    <StorageOperationView title="Remover o nó pve3" phase="plan" destructive command={request} gate={{ ready: false, field: <TypedName name={node.name} value="" onChange={close} /> }} onClose={close}>
      <NodeRemovalBody name={node.name} plan={plan} />
    </StorageOperationView>
  ),
};

/** With an API token, the line to run on the node takes the place of the button. */
export const RefusedByToken: Story = {
  render: () => (
    <StorageOperationView title="Remover o nó pve3" phase="guide" destructive command={request} onClose={close}>
      <NodeRemovalBody name={node.name} plan={plan} />
      <RootCommand refused plan={plan} reason="O Proxmox só deixa o próprio root@pam remover um nó e recusa todo token de API." />
    </StorageOperationView>
  ),
};

export const OutOfHighAvailability: Story = {
  render: () => (
    <StorageOperationView title="Tirar 100 web da alta disponibilidade" phase="plan" destructive command={resourceRequest("casa", "remove", 100)} onClose={close}>
      <ClusterNotes notes={["A máquina fica como está e deixa de ser vigiada: se o nó dela falhar, nada a liga em outro."]} />
      <ResourceFacts resource={sample.resources[0]!} />
    </StorageOperationView>
  ),
};

export const GroupIsUsed: Story = {
  render: () => (
    <StorageOperationView title="Remover o grupo principal" phase="refused" destructive command={groupRequest("casa", "remove", "principal")} onClose={close}>
      <GroupInUse name="principal" resources={["vm:100"]} />
    </StorageOperationView>
  ),
};
