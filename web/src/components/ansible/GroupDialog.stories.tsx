/** Storybook stories for GroupDialog (spec 0109, T040). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { GroupDialog } from "../../modules/ansible/GroupDialog.tsx";
import { inAnsible, production, places } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof GroupDialog> = {
  title: "Ansible/GroupDialog",
  component: GroupDialog,
  decorators: inAnsible(),
  args: { target: production, groups: places.groups, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof GroupDialog>;

export const Default: Story = {};
