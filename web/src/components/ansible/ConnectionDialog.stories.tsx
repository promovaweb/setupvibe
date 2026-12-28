/** Storybook stories for ConnectionDialog (spec 0109, T040). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ConnectionDialog } from "../../modules/ansible/ConnectionDialog.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof ConnectionDialog> = {
  title: "Ansible/ConnectionDialog",
  component: ConnectionDialog,
  decorators: inAnsible(),
  args: { target: production, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof ConnectionDialog>;

export const Default: Story = {};

export const OneMachine: Story = { args: { limit: "web-01" } };
