/** Storybook stories for KeyDialog (spec 0109, T041). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleKey } from "../../../tests/modules/fixtures.ts";
import { KeyDialog } from "../../modules/ansible/KeyDialog.tsx";
import { inAnsible, production, staging } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof KeyDialog> = {
  title: "Ansible/KeyDialog",
  component: KeyDialog,
  decorators: inAnsible(),
  args: { target: production, action: "generate", onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof KeyDialog>;

export const Default: Story = {};

export const Register: Story = { args: { action: "register" } };

export const Export: Story = { args: { action: "export" } };

export const Import: Story = { args: { action: "import" } };

/** No copy was ever made: the way to export comes before the name. */
export const RotateWithoutCopy: Story = { args: { target: staging, action: "rotate", row: ansibleKey("homologacao") } };

export const Remove: Story = { args: { action: "remove", row: ansibleKey("producao", { encryptedFiles: 3, exportedAt: "2026-12-20T15:00:00.000Z" }) } };
