/** Storybook stories for HistoryTab (spec 0110, T036). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleSample } from "../../../tests/modules/fixtures.ts";
import { HistoryTab } from "../../modules/ansible/HistoryTab.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof HistoryTab> = {
  title: "Ansible/HistoryTab",
  component: HistoryTab,
  decorators: inAnsible(),
  args: { target: production },
};

export default meta;
type Story = StoryObj<typeof HistoryTab>;

/** One run of each end. */
export const Default: Story = {};

export const Empty: Story = { decorators: inAnsible({ sample: ansibleSample({ runs: [] }) }) };

export const Loading: Story = { decorators: inAnsible({ loading: true }) };

export const Failed: Story = { decorators: inAnsible({ sample: ansibleSample({ fails: { runs: { status: 500, code: "generic_error" } } }) }) };
