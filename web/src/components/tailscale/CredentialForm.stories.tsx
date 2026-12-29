/** Storybook stories for CredentialForm (spec 0117, T040). */
import type { Meta, StoryObj } from "@storybook/react";
import { CredentialForm } from "./CredentialForm.tsx";

const meta: Meta<typeof CredentialForm> = {
  title: "Tailscale/CredentialForm",
  component: CredentialForm,
};

export default meta;
type Story = StoryObj<typeof CredentialForm>;

export const Default: Story = {
  args: {
    hasExisting: false,
    busy: false,
    onSubmit: async () => true,
  },
};

export const Replacing: Story = {
  args: {
    hasExisting: true,
    busy: false,
    onSubmit: async () => true,
  },
};
