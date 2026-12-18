/** Storybook stories for PinInput (spec 0082, T007). */
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { PinInput, type PinInputProps } from "./PinInput.tsx";

function ControlledPin(props: Omit<PinInputProps, "onChange">) {
  const [value, setValue] = useState(props.value);
  return (
    <div className="max-w-sm">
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
      help="Digite o PIN definido na configuração inicial."
    />
  ),
};

export const Complete: Story = {
  render: () => (
    <ControlledPin
      label="PIN de 6 dígitos"
      name="pin-complete"
      value="482915"
      autoComplete="current-password"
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
      error="PIN inválido. Tente novamente."
      shake={1}
    />
  ),
};
