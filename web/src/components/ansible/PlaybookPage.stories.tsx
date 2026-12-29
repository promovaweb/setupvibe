/** Storybook stories for PlaybookPage (spec 0110, T036). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleSample } from "../../../tests/modules/fixtures.ts";
import { PlaybookPage } from "../../modules/ansible/PlaybookPage.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const at = "/ansible/infra/producao/playbooks/site.yml";
const meta: Meta<typeof PlaybookPage> = {
  title: "Ansible/PlaybookPage",
  component: PlaybookPage,
  decorators: inAnsible({ at }),
};

export default meta;
type Story = StoryObj<typeof PlaybookPage>;

/** The tasks in order, the machines and the three actions from the safest. */
export const Default: Story = {};

export const WithWarnings: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/playbooks/playbooks%2Fbackup.yml" }) };

export const CannotBeRead: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/playbooks/antigo.yml" }) };

export const NotFound: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/playbooks/nada.yml" }) };

export const WithoutAnsible: Story = { decorators: inAnsible({ at, sample: ansibleSample({ installed: false }) }) };

export const Loading: Story = { decorators: inAnsible({ at, loading: true }) };
