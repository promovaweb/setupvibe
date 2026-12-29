/** Storybook stories for PlaybooksTab (spec 0110, T036). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleSample } from "../../../tests/modules/fixtures.ts";
import { PlaybooksTab } from "../../modules/ansible/PlaybooksTab.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof PlaybooksTab> = {
  title: "Ansible/PlaybooksTab",
  component: PlaybooksTab,
  decorators: inAnsible(),
  args: { target: production },
};

export default meta;
type Story = StoryObj<typeof PlaybooksTab>;

/** Each playbook with its target and the last run; one cannot be read. */
export const Default: Story = {};

export const Empty: Story = { decorators: inAnsible({ sample: ansibleSample({ projects: [{ ...ansibleSample().projects[0]!, playbooks: [] }] }) }) };

export const Loading: Story = { decorators: inAnsible({ loading: true }) };

export const Failed: Story = { decorators: inAnsible({ sample: ansibleSample({ fails: { playbooks: { status: 500, code: "generic_error" } } }) }) };

/** Without the history the playbooks are still here. */
export const WithoutHistory: Story = { decorators: inAnsible({ sample: ansibleSample({ fails: { runs: { status: 500, code: "generic_error" } } }) }) };
