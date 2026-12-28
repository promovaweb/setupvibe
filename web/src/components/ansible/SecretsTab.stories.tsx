/** Storybook stories for SecretsTab (spec 0109, T041). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleInfra, ansibleSample, ansibleWithKey } from "../../../tests/modules/fixtures.ts";
import { SecretsTab } from "../../modules/ansible/SecretsTab.tsx";
import { inAnsible, production } from "../../../../.storybook/ansible-service.tsx";

const meta: Meta<typeof SecretsTab> = {
  title: "Ansible/SecretsTab",
  component: SecretsTab,
  decorators: inAnsible(),
  args: { target: production },
};

export default meta;
type Story = StoryObj<typeof SecretsTab>;

/** The summary, the secrets and the open values. */
export const Default: Story = {};

export const SecretOpen: Story = { decorators: inAnsible({ at: "/ansible/infra?tab=secrets&secret=all/api_token" }) };

export const OnlyMissing: Story = { decorators: inAnsible({ at: "/ansible/infra?tab=secrets&filter=missing" }) };

export const Loading: Story = { decorators: inAnsible({ loading: true }) };

/** The first secret waits for the key. */
export const NoKeyYet: Story = { args: { target: { project: "loja", environment: "producao" } } };

export const Empty: Story = { decorators: inAnsible({ sample: ansibleSample({ projects: [ansibleInfra({ findings: [], environments: ansibleInfra().environments.map((env) => ({ ...env, secrets: [] })) })] }) }) };

export const MissingKey: Story = { decorators: inAnsible({ sample: ansibleWithKey("producao", { state: "missing", stored: false }) }) };

export const WrongKey: Story = { decorators: inAnsible({ sample: ansibleWithKey("producao", { state: "wrong" }) }) };

export const Failed: Story = { decorators: inAnsible({ sample: ansibleSample({ fails: { secrets: { status: 500, code: "generic_error" } } }) }) };
