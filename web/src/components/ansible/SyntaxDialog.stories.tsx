/** Storybook stories for SyntaxDialog (spec 0110, T036). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { SyntaxDialog } from "../../modules/ansible/SyntaxDialog.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof SyntaxDialog> = {
  title: "Ansible/SyntaxDialog",
  component: SyntaxDialog,
  decorators: inAnsible(),
  args: { target: production, file: "site.yml", onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof SyntaxDialog>;

/** It starts by itself: nothing on the machines changes. */
export const Default: Story = {};

export const WithAnError: Story = { args: { file: "antigo.yml" } };
