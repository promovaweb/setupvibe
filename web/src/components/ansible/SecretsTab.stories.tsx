/** Storybook stories for SecretsTab (spec 0109, T041). The component lives in web/src/modules/ansible/. */
import { useEffect } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { useScreenState } from "../../lib/url.ts";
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

/** The filter is in the history, not in the address. */
export const OnlyMissing: Story = {
  render: function OnlyMissing(args) {
    const { set } = useScreenState();
    useEffect(() => {
      set({ filter: "missing" });
      return () => set({ filter: null });
    }, []);
    return <SecretsTab {...args} />;
  },
};

export const Loading: Story = { decorators: inAnsible({ loading: true }) };

/** The first secret waits for the key. */
export const NoKeyYet: Story = { args: { target: { project: "loja", environment: "producao" } } };

export const Empty: Story = { decorators: inAnsible({ sample: ansibleSample({ projects: [ansibleInfra({ findings: [], environments: ansibleInfra().environments.map((env) => ({ ...env, secrets: [] })) })] }) }) };

export const MissingKey: Story = { decorators: inAnsible({ sample: ansibleWithKey("producao", { state: "missing", stored: false }) }) };

export const WrongKey: Story = { decorators: inAnsible({ sample: ansibleWithKey("producao", { state: "wrong" }) }) };

export const Failed: Story = { decorators: inAnsible({ sample: ansibleSample({ fails: { secrets: { status: 500, code: "generic_error" } } }) }) };
