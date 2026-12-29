/** Storybook stories for LintTab (spec 0113). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleLint, ansibleLintClean } from "../../../tests/modules/fixtures.ts";
import { LintTab } from "../../modules/ansible/LintTab.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof LintTab> = {
  title: "Ansible/LintTab",
  component: LintTab,
  decorators: inAnsible({ at: "/ansible/infra/producao/lint" }),
  args: { target: production },
};

export default meta;
type Story = StoryObj<typeof LintTab>;

/** Before the first check. */
export const Default: Story = {};

export const Findings: Story = { args: { initial: ansibleLint() } };

export const Clean: Story = { args: { initial: ansibleLintClean() } };
