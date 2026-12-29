/** Storybook stories for TagDialog (spec 0108). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxGroupsAnswer, proxmoxGroupsSample } from "../../../tests/modules/proxmox-groups-fixtures.ts";
import type { ProxmoxTagPlan } from "../../lib/types.ts";
import { tagRequest } from "../../modules/proxmox/groups.ts";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";
import { TagChanges, TagDialog } from "../../modules/proxmox/TagDialog.tsx";

const sample = proxmoxGroupsSample();
const close = () => undefined;
const planOf = (action: "add" | "remove", tag: string) => {
  const request = tagRequest("casa", action, tag, { vmids: [100, 101, 102] });
  return { request, plan: proxmoxGroupsAnswer(sample, request.command, request.args, request.options).plan as ProxmoxTagPlan };
};

const meta: Meta<typeof TagDialog> = {
  title: "Proxmox/TagDialog",
  component: TagDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", action: "add", selector: { vmids: [100, 102] }, count: 2, suggestions: ["producao", "web"], onClose: close },
};

export default meta;
type Story = StoryObj<typeof TagDialog>;

/** The tag to put, with the ones in use as suggestions. */
export const Default: Story = {};

export const Remove: Story = { args: { action: "remove" } };

/** The plan: each machine with its tags before and after, and the one that does not change. */
export const Plan: Story = {
  render: () => {
    const { request, plan } = planOf("add", "web");
    return (
      <StorageOperationView title="Pôr etiqueta em 3 máquinas" phase="plan" command={request} onClose={close}>
        <TagChanges plan={plan} />
      </StorageOperationView>
    );
  },
};
