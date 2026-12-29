/** Storybook stories for RunDialog (spec 0110, T036). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { RunDialog } from "../../modules/ansible/RunDialog.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof RunDialog> = {
  title: "Ansible/RunDialog",
  component: RunDialog,
  decorators: inAnsible(),
  args: { target: production, file: "site.yml", mode: "run", onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof RunDialog>;

/** Only the environment is asked; the rest is closed. */
export const Default: Story = {};

export const Simulate: Story = { args: { mode: "simulate" } };

/** A run asked again: what it had comes filled. */
export const Again: Story = { args: { initial: { limit: "web", tags: "nginx", vars: "versao=1.27" } } };
