/** Storybook stories for HostDialog (spec 0109, T040). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleInfra } from "../../../tests/modules/fixtures.ts";
import { HostDialog } from "../../modules/ansible/HostDialog.tsx";
import { inAnsible, production, places } from "../../../../.storybook/ansible-service.tsx";

const host = ansibleInfra().environments[0]!.hosts.find((entry) => entry.name === "web-01")!;

const meta: Meta<typeof HostDialog> = {
  title: "Ansible/HostDialog",
  component: HostDialog,
  decorators: inAnsible(),
  args: { target: production, groups: places.groups, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof HostDialog>;

export const Default: Story = {};

export const Edit: Story = { args: { host: { ...host, direct: ["web"] } } };

export const NoGroups: Story = { args: { groups: [] } };
