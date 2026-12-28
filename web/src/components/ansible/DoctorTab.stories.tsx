/** Storybook stories for DoctorTab (spec 0109, T041). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleInfra, ansibleSample } from "../../../tests/modules/fixtures.ts";
import { DoctorTab } from "../../modules/ansible/DoctorTab.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof DoctorTab> = {
  title: "Ansible/DoctorTab",
  component: DoctorTab,
  decorators: inAnsible(),
  args: { project: "infra" },
};

export default meta;
type Story = StoryObj<typeof DoctorTab>;

/** The problems first, each with its solution. */
export const Default: Story = {};

export const AllGood: Story = { decorators: inAnsible({ sample: ansibleSample({ projects: [ansibleInfra({ checks: ansibleInfra().checks.filter((check) => check.status === "ok") })] }) }) };

export const WithoutAnsible: Story = { decorators: inAnsible({ sample: ansibleSample({ installed: false }) }) };

export const Loading: Story = { decorators: inAnsible({ loading: true }) };

export const Failed: Story = { decorators: inAnsible({ sample: ansibleSample({ fails: { doctor: { status: 500, code: "generic_error" } } }) }) };
