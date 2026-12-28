/** Storybook stories for KeysTab (spec 0109, T041). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleSample, ansibleWithKey } from "../../../tests/modules/fixtures.ts";
import { KeysTab } from "../../modules/ansible/KeysTab.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof KeysTab> = {
  title: "Ansible/KeysTab",
  component: KeysTab,
  decorators: inAnsible(),
  args: { project: "infra" },
};

export default meta;
type Story = StoryObj<typeof KeysTab>;

export const Default: Story = {};

export const NoKeyYet: Story = { args: { project: "loja" } };

export const Missing: Story = { decorators: inAnsible({ sample: ansibleWithKey("producao", { state: "missing", stored: false, exportedAt: null }) }) };

/** The key does not open one of the files. */
export const Wrong: Story = { decorators: inAnsible({ sample: ansibleWithKey("producao", { state: "wrong", locked: ["inventory/producao/group_vars/web/vault.yml"] }) }) };

export const CutRotation: Story = { decorators: inAnsible({ sample: ansibleWithKey("producao", { rotationPending: true }) }) };

export const Loading: Story = { decorators: inAnsible({ loading: true }) };

export const Failed: Story = { decorators: inAnsible({ sample: ansibleSample({ fails: { keys: { status: 500, code: "generic_error" } } }) }) };
