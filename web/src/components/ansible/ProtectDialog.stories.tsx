/** Storybook stories for ProtectDialog (spec 0109, T041). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleInfra } from "../../../tests/modules/fixtures.ts";
import { ProtectDialog } from "../../modules/ansible/ProtectDialog.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const finding = { ...ansibleInfra().findings[0]!, name: "smtp_password" };

const meta: Meta<typeof ProtectDialog> = {
  title: "Ansible/ProtectDialog",
  component: ProtectDialog,
  decorators: inAnsible(),
  args: { target: production, finding, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof ProtectDialog>;

/** Git already has the value: the plan says so. */
export const Default: Story = {};

export const OutOfGit: Story = { args: { finding: { ...finding, inGit: false } } };
