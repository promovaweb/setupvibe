/** Storybook stories for AdhocDialog (spec 0110, T036). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { AdhocDialog } from "../../modules/ansible/AdhocDialog.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof AdhocDialog> = {
  title: "Ansible/AdhocDialog",
  component: AdhocDialog,
  decorators: inAnsible(),
  args: { target: production, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof AdhocDialog>;

/** Where, the module and its arguments. */
export const Default: Story = {};

export const Filled: Story = { args: { initial: { scope: "group:web", args: "uptime" } } };
