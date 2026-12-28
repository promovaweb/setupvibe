/** Storybook stories for ProjectDialog (spec 0109, T040). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ProjectDialog } from "../../modules/ansible/ProjectDialog.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof ProjectDialog> = {
  title: "Ansible/ProjectDialog",
  component: ProjectDialog,
  decorators: inAnsible(),
  args: { onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof ProjectDialog>;

export const Default: Story = {};

export const Create: Story = { args: { initial: { origin: "new", path: "~/projetos/site", environments: "producao, homologacao" } } };

/** Only the folder is asked: the project keeps its name and its keys. */
export const NewPlace: Story = { args: { moving: "antigo" } };
