/** Storybook stories for TemplatePage (spec 0113). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleSample } from "../../../tests/modules/fixtures.ts";
import { TemplatePage } from "../../modules/ansible/TemplatePage.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof TemplatePage> = {
  title: "Ansible/TemplatePage",
  component: TemplatePage,
  decorators: inAnsible({ at: "/ansible/infra/producao/templates/vps-setup" }),
};

export default meta;
type Story = StoryObj<typeof TemplatePage>;

/** One that changes who can enter the server. */
export const Default: Story = {};

export const People: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/templates/team-access", sample: ansibleSample() }) };

export const NoSecrets: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/templates/server-check", sample: ansibleSample() }) };

export const NotFound: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/templates/nada", sample: ansibleSample() }) };

export const Failed: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/templates/vps-setup", sample: ansibleSample({ fails: { template: { status: 500, code: "generic_error" } } }) }) };
