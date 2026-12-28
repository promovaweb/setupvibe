/** Storybook stories for VarDialog (spec 0109, T040). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { VarDialog } from "../../modules/ansible/VarDialog.tsx";
import { inAnsible, production, places } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof VarDialog> = {
  title: "Ansible/VarDialog",
  component: VarDialog,
  decorators: inAnsible(),
  args: { target: production, places: places, onSecret: () => undefined, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof VarDialog>;

export const Default: Story = {};

export const Edit: Story = { args: { variable: { name: "app_dir", value: "/srv/app" }, scope: { kind: "group", name: "web" } } };

/** The name is of a secret: the form leads to the one that encrypts it. */
export const LooksLikeASecret: Story = { args: { variable: { name: "redis_password", value: "" }, scope: { kind: "host", name: "web-01" } } };
