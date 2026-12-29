/** Storybook stories for HostPage (spec 0111). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleInfra, ansibleSample } from "../../../tests/modules/fixtures.ts";
import { HostPage } from "../../modules/ansible/HostPage.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const at = "/ansible/infra/producao/machines/web-01";
/** The sample with a machine that comes from a script. */
const scripted = ansibleInfra();
scripted.environments[0]!.hosts = scripted.environments[0]!.hosts.map((host) => (host.name === "vps-01" ? { ...host, readOnly: true } : host));

const meta: Meta<typeof HostPage> = {
  title: "Ansible/HostPage",
  component: HostPage,
  decorators: inAnsible({ at }),
};

export default meta;
type Story = StoryObj<typeof HostPage>;

/** Each variable with the file and the line it comes from; the secret shows no value. */
export const Default: Story = {};

export const FromAScript: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/machines/vps-01", sample: ansibleSample({ projects: [scripted] }) }) };

export const NoVariables: Story = { decorators: inAnsible({ at: "/ansible/infra/homologacao/machines/hml-web-01" }) };

export const Loading: Story = { decorators: inAnsible({ at, loading: true }) };

export const Failed: Story = { decorators: inAnsible({ at, sample: ansibleSample({ fails: { inventory: { status: 500, code: "generic_error" } } }) }) };

export const VariablesFailed: Story = { decorators: inAnsible({ at, sample: ansibleSample({ fails: { host: { status: 500, code: "generic_error" } } }) }) };

export const NotFound: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/machines/web-99" }) };
