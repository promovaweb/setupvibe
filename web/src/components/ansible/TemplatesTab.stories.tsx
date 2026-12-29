/** Storybook stories for TemplatesTab (spec 0113). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleSample } from "../../../tests/modules/fixtures.ts";
import { TemplatesTab } from "../../modules/ansible/TemplatesTab.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof TemplatesTab> = {
  title: "Ansible/TemplatesTab",
  component: TemplatesTab,
  decorators: inAnsible({ at: "/ansible/infra/producao/templates" }),
  args: { target: production },
};

export default meta;
type Story = StoryObj<typeof TemplatesTab>;

/** The seven templates of the product. */
export const Default: Story = {};

export const Loading: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/templates", loading: true }) };

export const Failed: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/templates", sample: ansibleSample({ fails: { templates: { status: 500, code: "generic_error" } } }) }) };
