/** Storybook stories for SecretPage (spec 0111). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleInfra, ansibleSample } from "../../../tests/modules/fixtures.ts";
import { SecretPage } from "../../modules/ansible/SecretPage.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const at = "/ansible/infra/producao/secrets/db_password";
/** The sample with the same name in a group and in a machine. */
const repeated = ansibleInfra();
repeated.environments[0]!.secrets.push({ ...repeated.environments[0]!.secrets.find((secret) => secret.name === "db_password")!, scope: { kind: "host", name: "db-01" }, file: "inventory/producao/host_vars/db-01/vault.yml", usedIn: [] });
/** The sample with a secret the key does not open. */
const locked = ansibleInfra();
locked.environments[0]!.secrets = locked.environments[0]!.secrets.map((secret) => ({ ...secret, opened: false }));

const meta: Meta<typeof SecretPage> = {
  title: "Ansible/SecretPage",
  component: SecretPage,
  decorators: inAnsible({ at }),
};

export default meta;
type Story = StoryObj<typeof SecretPage>;

/** Where it is used, and the command that shows the value in a terminal. */
export const Default: Story = {};

export const MissingInAnother: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/secrets/api_token" }) };

export const SameNameInTwoPlaces: Story = { decorators: inAnsible({ at, sample: ansibleSample({ projects: [repeated] }) }) };

export const WithTheScope: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/secrets/host%3Adb-01/db_password", sample: ansibleSample({ projects: [repeated] }) }) };

export const Locked: Story = { decorators: inAnsible({ at, sample: ansibleSample({ projects: [locked] }) }) };

export const Loading: Story = { decorators: inAnsible({ at, loading: true }) };

export const Failed: Story = { decorators: inAnsible({ at, sample: ansibleSample({ fails: { secrets: { status: 500, code: "generic_error" } } }) }) };

export const NotFound: Story = { decorators: inAnsible({ at: "/ansible/infra/producao/secrets/nada" }) };
