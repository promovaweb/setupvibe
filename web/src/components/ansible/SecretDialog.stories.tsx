/** Storybook stories for SecretDialog (spec 0109, T041). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { SecretDialog } from "../../modules/ansible/SecretDialog.tsx";
import { inAnsible, production, places } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof SecretDialog> = {
  title: "Ansible/SecretDialog",
  component: SecretDialog,
  decorators: inAnsible(),
  args: { target: production, places: places, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof SecretDialog>;

export const Default: Story = {};

export const WithTheNameKnown: Story = { args: { ask: { name: "redis_password", scope: { kind: "host", name: "web-01" } } } };

export const ChangeValue: Story = { args: { ask: { name: "db_password", scope: { kind: "group", name: "web" }, change: true } } };
