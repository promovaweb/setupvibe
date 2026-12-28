/** Storybook stories for AnsiblePage (spec 0109, T039). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleSample, ansibleWithKey } from "../../../tests/modules/fixtures.ts";
import { AnsiblePage } from "../../modules/ansible/AnsiblePage.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof AnsiblePage> = {
  title: "Ansible/AnsiblePage",
  component: AnsiblePage,
  decorators: inAnsible({ at: "/ansible" }),
};

export default meta;
type Story = StoryObj<typeof AnsiblePage>;

/** Three projects: one in order, one without a key and one whose folder is gone. */
export const Default: Story = {};

export const Loading: Story = { decorators: inAnsible({ at: "/ansible", loading: true }) };

export const Empty: Story = { decorators: inAnsible({ at: "/ansible", sample: ansibleSample({ projects: [] }) }) };

export const Failed: Story = { decorators: inAnsible({ at: "/ansible", sample: ansibleSample({ fails: { all: { status: 500, code: "generic_error" }, projects: { status: 500, code: "generic_error" } } }) }) };

export const WrongKey: Story = { decorators: inAnsible({ at: "/ansible", sample: ansibleWithKey("producao", { state: "wrong" }) }) };

export const MissingKey: Story = { decorators: inAnsible({ at: "/ansible", sample: ansibleWithKey("producao", { state: "missing", stored: false }) }) };
