/** Storybook stories for ModulesTab (spec 0113). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleSample } from "../../../tests/modules/fixtures.ts";
import { ModulesTab } from "../../modules/ansible/ModulesTab.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof ModulesTab> = {
  title: "Ansible/ModulesTab",
  component: ModulesTab,
  decorators: inAnsible({ at: "/ansible/infra/producao/modules" }),
  args: { target: production },
};

export default meta;
type Story = StoryObj<typeof ModulesTab>;

/** The first page of the modules. */
export const Default: Story = {};

export const StillReading: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/modules", sample: ansibleSample({ modulesLoading: 1000 }) }) };

export const Loading: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/modules", loading: true }) };

export const Empty: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/modules", sample: ansibleSample({ modules: [] }) }) };

export const Failed: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/modules", sample: ansibleSample({ fails: { modules: { status: 500, code: "generic_error" } } }) }) };
