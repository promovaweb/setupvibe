/** Storybook stories for GalaxyDialog (spec 0113). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleGalaxy } from "../../../tests/modules/fixtures.ts";
import { GalaxyDialog } from "../../modules/ansible/GalaxyTab.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof GalaxyDialog> = {
  title: "Ansible/GalaxyDialog",
  component: GalaxyDialog,
  decorators: inAnsible({ at: "/ansible/infra/producao/galaxy" }),
  args: { project: "infra", ask: { kind: "install" }, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof GalaxyDialog>;

/** What is asked and missing, before the confirmation. */
export const Default: Story = {};

export const Upgrade: Story = { args: { ask: { kind: "upgrade" } } };

export const Remove: Story = { args: { ask: { kind: "remove", item: ansibleGalaxy()[2]! } } };
