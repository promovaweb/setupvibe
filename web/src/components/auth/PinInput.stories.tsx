/** Storybook stories for the Terminal PinInput (specs 0082 and 0112). */
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { PinInput, type PinInputProps } from "./PinInput.tsx";

function ControlledPin(props: Omit<PinInputProps, "onChange">) {
  const [value, setValue] = useState(props.value);
  return (
    <div className="max-w-xl">
      <PinInput {...props} value={value} onChange={setValue} />
    </div>
  );
}

const meta: Meta<typeof PinInput> = {
  title: "Auth/PinInput",
  component: PinInput,
};

export default meta;
type Story = StoryObj<typeof PinInput>;

export const Default: Story = {
  render: () => (
    <ControlledPin
      label="PIN de 6 dígitos"
      name="pin"
      value="4829"
      autoComplete="current-password"
      variant="login"
      reserve={false}
    />
  ),
};

export const SetupRow: Story = {
  render: () => (
    <ControlledPin
      label="PIN de 6 dígitos"
      name="new-pin"
      value="482915"
      autoComplete="new-password"
      variant="setup"
      help="Sem repetições, sequências ou PINs comuns"
    />
  ),
};

export const Error: Story = {
  render: () => (
    <ControlledPin
      label="PIN de 6 dígitos"
      name="pin-error"
      value="111111"
      autoComplete="current-password"
      variant="setup"
      error="PIN fácil de adivinhar: evite dígitos repetidos, sequências e PINs comuns"
      shake={1}
    />
  ),
};
