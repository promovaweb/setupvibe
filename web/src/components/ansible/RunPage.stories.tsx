/** Storybook stories for RunPage (spec 0110, T036). The component lives in web/src/modules/ansible/. */
import type { Meta, StoryObj } from "@storybook/react";
import { ansibleCut, ansiblePartialRun, ansibleRunId, ansibleSample } from "../../../tests/modules/fixtures.ts";
import { RunPage } from "../../modules/ansible/RunPage.tsx";
import { inAnsible } from "../../../../.storybook/ansible-service.tsx";

const at = (n: number) => `/ansible/infra/producao/history/${ansibleRunId(n)}`;
const going = ansibleSample();
going.runs!.unshift(ansibleCut(ansiblePartialRun({ id: ansibleRunId(50) }), 6));

const meta: Meta<typeof RunPage> = {
  title: "Ansible/RunPage",
  component: RunPage,
  decorators: inAnsible({ at: at(7) }),
};

export default meta;
type Story = StoryObj<typeof RunPage>;

/** A failure on some of the machines: they come first, with the reason. */
export const Default: Story = {};

export const Running: Story = { decorators: inAnsible({ at: at(50), sample: going }) };

export const Simulated: Story = { decorators: inAnsible({ at: at(5) }) };

export const Cancelled: Story = { decorators: inAnsible({ at: at(6) }) };

export const OutOfTime: Story = { decorators: inAnsible({ at: at(2) }) };

export const Interrupted: Story = { decorators: inAnsible({ at: at(1) }) };

export const SingleCommand: Story = { decorators: inAnsible({ at: at(4) }) };

export const NotFound: Story = { decorators: inAnsible({ at: at(99) }) };

export const Loading: Story = { decorators: inAnsible({ at: at(7), loading: true }) };

export const Failed: Story = { decorators: inAnsible({ at: at(7), sample: ansibleSample({ fails: { run: { status: 500, code: "generic_error" } } }) }) };
