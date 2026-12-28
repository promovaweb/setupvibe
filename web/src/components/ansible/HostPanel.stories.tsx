/** Storybook stories for HostPanel (spec 0109, T039). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleInfra, ansibleSample } from "../../../tests/modules/fixtures.ts";
import { HostPanel } from "../../modules/ansible/HostPanel.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const inventory = ansibleInfra().environments[0]!;
const host = (name: string) => inventory.hosts.find((entry) => entry.name === name)!;
const nothing = () => undefined;

const meta: Meta<typeof HostPanel> = {
  title: "Ansible/HostPanel",
  component: HostPanel,
  decorators: inAnsible(),
  args: { target: production, host: host("web-01"), onVariable: nothing, onRemoveVariable: nothing, onEdit: nothing },
};

export default meta;
type Story = StoryObj<typeof HostPanel>;

/** Each variable with the file and the line it comes from; the secret shows no value. */
export const Default: Story = {};

export const FromAScript: Story = { args: { host: { ...host("vps-01"), readOnly: true } } };

export const NoVariables: Story = { args: { target: { project: "infra", environment: "homologacao" }, host: { ...host("web-01"), name: "hml-web-01" } } };

export const Loading: Story = { decorators: inAnsible({ loading: true }) };

export const Failed: Story = { decorators: inAnsible({ sample: ansibleSample({ fails: { host: { status: 500, code: "generic_error" } } }) }) };
