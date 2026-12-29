/** Storybook stories for MachinesTab (spec 0109, T039). The component lives in web/src/modules/ansible/. */
import { useEffect } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { useScreenState } from "../../lib/url.ts";
import { ansibleSample } from "../../../tests/modules/fixtures.ts";
import { MachinesTab } from "../../modules/ansible/MachinesTab.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof MachinesTab> = {
  title: "Ansible/MachinesTab",
  component: MachinesTab,
  decorators: inAnsible(),
  args: { target: production },
};

export default meta;
type Story = StoryObj<typeof MachinesTab>;

export const Default: Story = {};

/** The group is in the history, not in the address. */
export const GroupOpen: Story = {
  render: function GroupOpen(args) {
    const { set } = useScreenState();
    useEffect(() => {
      set({ group: "app" });
      return () => set({ group: null });
    }, []);
    return <MachinesTab {...args} />;
  },
};

export const Loading: Story = { decorators: inAnsible({ loading: true }) };

export const Empty: Story = { args: { target: { project: "loja", environment: "producao" } } };

export const Failed: Story = { decorators: inAnsible({ sample: ansibleSample({ fails: { inventory: { status: 500, code: "generic_error" } } }) }) };

/** Ansible refused a file of the inventory: its words come with the error. */
export const InventoryRefused: Story = { decorators: inAnsible({ sample: ansibleSample({ fails: { inventory: { status: 409, code: "config", message: "inventory/producao/hosts.yml:7: mapping values are not allowed here." } } }) }) };

export const WithoutAnsible: Story = { decorators: inAnsible({ sample: ansibleSample({ installed: false }) }) };
