/** Storybook stories for LintFixDialog (spec 0113). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleLint } from "../../../tests/modules/fixtures.ts";
import { LintFixDialog } from "../../modules/ansible/LintTab.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof LintFixDialog> = {
  title: "Ansible/LintFixDialog",
  component: LintFixDialog,
  decorators: inAnsible({ at: "/ansible/infra/producao/lint" }),
  args: { project: "infra", report: ansibleLint(), onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof LintFixDialog>;

/** The rules that go in the correction. */
export const Default: Story = {};
