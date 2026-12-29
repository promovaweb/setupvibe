/** Storybook stories for PoolDialog (spec 0108). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxGroupsAnswer, proxmoxGroupsSample } from "../../../tests/modules/proxmox-groups-fixtures.ts";
import type { ProxmoxPoolAddPlan } from "../../lib/types.ts";
import { poolAddRequest } from "../../modules/proxmox/groups.ts";
import { GroupMachines } from "../../modules/proxmox/GroupParts.tsx";
import { PoolDropDialog, PoolForm, PoolMembersDialog } from "../../modules/proxmox/PoolDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxGroupsSample();
const close = () => undefined;
const guests = sample.guests.map((guest) => ({ vmid: guest.vmid, name: guest.name, template: guest.template, pool: sample.memberOf[guest.vmid] ?? null }));
const request = poolAddRequest("casa", "producao", [102], [], false);
const plan = proxmoxGroupsAnswer(sample, request.command, request.args, request.options).plan as ProxmoxPoolAddPlan;

const meta: Meta<typeof PoolForm> = {
  title: "Proxmox/PoolDialog",
  component: PoolForm,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", taken: ["producao", "laboratorio", "vazio"], onClose: close },
};

export default meta;
type Story = StoryObj<typeof PoolForm>;

/** New pool: the button waits for a name. */
export const Default: Story = {};

/** Edit the comment: the button waits for a change. */
export const Edit: Story = { args: { pool: { poolid: "producao", comment: "Clientes" } } };

/** Put machines in a pool: each one says where it is now. */
export const AddMembers: Story = { render: () => <PoolMembersDialog connection="casa" poolid="producao" guests={guests} storages={[{ name: "local-lvm", inPool: true }, { name: "cofre", inPool: false }]} onClose={close} /> };

/** A machine of another pool: the plan waits for the switch that moves it. */
export const Moving: Story = {
  render: () => (
    <StorageOperationView title="Pôr máquinas no pool producao" phase="plan" command={request} words={{ allow: "pve.gr.move", allowHelp: "pve.gr.moveHelp", nothing: "pve.gr.nothingNew" }} force={{ on: false, onChange: close }} onClose={close}>
      <GroupMachines label="Entram no pool" rows={plan.movingFrom.map((entry) => ({ key: entry.vmid, title: `${entry.vmid} ${entry.name}`, meta: `${entry.vmid} ${entry.name} sai do pool ${entry.fromPool}` }))} />
    </StorageOperationView>
  ),
};

/** Take machines out of a pool. */
export const Drop: Story = { render: () => <PoolDropDialog connection="casa" poolid="producao" guests={[{ vmid: 100, name: "web" }]} onClose={close} /> };
