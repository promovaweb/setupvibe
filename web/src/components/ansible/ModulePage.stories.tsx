/** Storybook stories for ModulePage (spec 0113). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleSample } from "../../../tests/modules/fixtures.ts";
import { ModulePage } from "../../modules/ansible/ModulePage.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof ModulePage> = {
  title: "Ansible/ModulePage",
  component: ModulePage,
  decorators: inAnsible({ at: "/ansible/infra/producao/modules/ansible.builtin.copy" }),
};

export default meta;
type Story = StoryObj<typeof ModulePage>;

/** The options, what it returns and the examples. */
export const Default: Story = {};

export const MissingCollection: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/modules/ansible.posix.mount", sample: ansibleSample() }) };

export const NotFound: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/modules/ansible.builtin.nada", sample: ansibleSample() }) };

export const Failed: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/modules/ansible.builtin.copy", sample: ansibleSample({ fails: { module: { status: 500, code: "generic_error" } } }) }) };
