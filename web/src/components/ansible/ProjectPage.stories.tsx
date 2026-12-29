/** Storybook stories for ProjectPage (spec 0109, T039). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleInfra, ansibleSample } from "../../../tests/modules/fixtures.ts";
import { ProjectPage } from "../../modules/ansible/ProjectPage.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const bare = ansibleInfra();
bare.detail = { ...bare.detail, environments: [] };
bare.environments = [];

const meta: Meta<typeof ProjectPage> = {
  title: "Ansible/ProjectPage",
  component: ProjectPage,
  decorators: inAnsible(),
  args: { project: "infra" },
};

export default meta;
type Story = StoryObj<typeof ProjectPage>;

export const Default: Story = {};

export const Staging: Story = { decorators: inAnsible({ at: "/ansible/infra/homologacao/machines" }) };

export const Secrets: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/secrets" }) };

export const Keys: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/keys" }) };

export const Doctor: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/doctor" }) };

export const Loading: Story = { decorators: inAnsible({ loading: true }) };

export const Failed: Story = { decorators: inAnsible({ sample: ansibleSample({ fails: { project: { status: 500, code: "generic_error" } } }) }) };

/** The folder of the project is gone: point to the new one, or take it out of the list. */
export const FolderGone: Story = { args: { project: "antigo" } };

export const NotInTheList: Story = { args: { project: "outro" } };

export const NoSuchEnvironment: Story = { decorators: inAnsible({ at: "/ansible/infra/teste/machines" }) };

export const NoSuchPart: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/nada" }) };

export const NoInventory: Story = { decorators: inAnsible({ sample: ansibleSample({ projects: [bare] }) }) };

export const WithoutAnsible: Story = { decorators: inAnsible({ sample: ansibleSample({ installed: false }) }) };
