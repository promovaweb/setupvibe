/** Storybook stories for GalaxyTab (spec 0113). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleSample } from "../../../tests/modules/fixtures.ts";
import { GalaxyTab } from "../../modules/ansible/GalaxyTab.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof GalaxyTab> = {
  title: "Ansible/GalaxyTab",
  component: GalaxyTab,
  decorators: inAnsible({ at: "/ansible/infra/producao/galaxy" }),
  args: { project: "infra" },
};

export default meta;
type Story = StoryObj<typeof GalaxyTab>;

/** One collection asked and missing, one from the system and a role of the project. */
export const Default: Story = {};

export const Loading: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/galaxy", loading: true }) };

export const Empty: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/galaxy", sample: ansibleSample({ galaxy: [] }) }) };

export const Failed: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/galaxy", sample: ansibleSample({ fails: { galaxy: { status: 500, code: "generic_error" } } }) }) };

export const NoAnsible: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/galaxy", sample: ansibleSample({ installed: false }) }) };
