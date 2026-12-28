/** Storybook stories for RemoveDialog (spec 0109, T040). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleInfra } from "../../../tests/modules/fixtures.ts";
import { RemoveDialog } from "../../modules/ansible/RemoveDialog.tsx";
import { inAnsible, production, places } from "../../../../.storybook/ansible-service.tsx";

const [inUse, unused] = ansibleInfra().environments[0]!.secrets;

const meta: Meta<typeof RemoveDialog> = {
  title: "Ansible/RemoveDialog",
  component: RemoveDialog,
  decorators: inAnsible(),
  args: { removal: { kind: "secret", secret: inUse!, target: production }, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof RemoveDialog>;

/** A secret in use: the places, the difference and one more confirmation. */
export const Default: Story = {};

export const UnusedSecret: Story = { args: { removal: { kind: "secret", secret: unused!, target: production } } };

export const Project: Story = { args: { removal: { kind: "project", name: "infra" } } };

export const Machine: Story = { args: { removal: { kind: "host", name: "web-02", target: production } } };

export const Group: Story = { args: { removal: { kind: "group", name: "web", target: production } } };

export const Variable: Story = { args: { removal: { kind: "var", name: "app_dir", scope: { kind: "group", name: "web" }, target: production } } };

export const Refused: Story = { args: { removal: { kind: "group", name: "web", target: production } }, decorators: inAnsible({ refuse: "The group web still has machines: web-01, web-02." }) };
