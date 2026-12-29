/** Storybook stories for BulkDialog (spec 0108). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxBulkPlan, proxmoxBulkResults, proxmoxGroupsRead, proxmoxGroupsSample } from "../../../tests/modules/proxmox-groups-fixtures.ts";
import { Dialog } from "../../components/ui/dialog.tsx";
import { ApiError } from "../../lib/api.ts";
import { BulkDialog, BulkFailure, BulkPlanBody, BulkProgress } from "../../modules/proxmox/BulkDialog.tsx";
import { guestStates, type ReadGroups } from "../../modules/proxmox/groups.ts";
import { GroupMismatch } from "../../modules/proxmox/GroupParts.tsx";

const sample = proxmoxGroupsSample();
const read = (async (connection: string, resource: string, params: Record<string, string | number> = {}) => {
  const found = proxmoxGroupsRead(sample, resource, new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])), connection);
  if (found === undefined || typeof found === "string") throw new ApiError(404, "not_found", "not_found");
  return found;
}) as ReadGroups;
const close = () => undefined;
const shutdown = proxmoxBulkPlan(sample, "shutdown", { vmids: [100, 101, 103] }, { stopOnError: true });

const meta: Meta<typeof BulkDialog> = {
  title: "Proxmox/BulkDialog",
  component: BulkDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", action: "start", selector: { vmids: [100, 102] }, marked: 2, read, onClose: close },
};

export default meta;
type Story = StoryObj<typeof BulkDialog>;

/** Start two machines: one gets the request, one is already on. */
export const Default: Story = {};

/** Shut down asks the count typed again. */
export const Shutdown: Story = { args: { action: "shutdown", selector: { vmids: [100, 101] } } };

/** Stop with a machine that has its protection on. */
export const Stop: Story = { args: { action: "stop", selector: { vmids: [100, 101, 103, 9000] }, marked: 4 } };

export const Loading: Story = { args: { read: (() => new Promise(() => undefined)) as ReadGroups } };

/** The plan alone, with who stays out and why. */
export const Plan: Story = {
  render: () => (
    <Dialog variant="wide" title="Ligar 3 máquinas" onClose={close}>
      <BulkPlanBody plan={proxmoxBulkPlan(sample, "start", { vmids: [100, 102, 9000] })} />
    </Dialog>
  ),
};

/** While it runs: done, running and queued. */
export const Running: Story = {
  render: () => (
    <Dialog variant="wide" title="Desligar 3 máquinas" onClose={close}>
      <BulkProgress rows={guestStates(shutdown, [{ status: "info", message: "guest 100 (pve1): ok" }, { status: "info", message: "guest 101 (pve1): running" }])} />
    </Dialog>
  ),
};

/** Some failed: the failed, the ones that did not start and the ones that worked. */
export const PartialFailure: Story = {
  render: () => (
    <Dialog variant="wide" title="Desligar 3 máquinas" onClose={close}>
      <BulkFailure plan={shutdown} results={proxmoxBulkResults(shutdown, [101])} />
    </Dialog>
  ),
};

/** The machines changed since the plan. */
export const Mismatch: Story = {
  render: () => (
    <Dialog variant="wide" title="Parar 2 máquinas" onClose={close}>
      <GroupMismatch planned={[100, 101]} now={[100, 101, 103]} />
    </Dialog>
  ),
};
