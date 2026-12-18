/** Storybook stories for SudoPasswordField (spec 0082, T007). */
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { SudoPasswordField, type SudoPasswordFieldProps } from "./SudoPasswordField.tsx";

function ControlledSudo(props: Omit<SudoPasswordFieldProps, "value" | "onChange" | "onSubmit">) {
  const [value, setValue] = useState("");
  return (
    <div className="max-w-md">
      <SudoPasswordField
        {...props}
        value={value}
        onChange={setValue}
        onSubmit={() => undefined}
      />
    </div>
  );
}

const meta: Meta<typeof SudoPasswordField> = {
  title: "Operation/SudoPasswordField",
  component: SudoPasswordField,
  decorators: [withMockService()],
};

export default meta;
type Story = StoryObj<typeof SudoPasswordField>;

export const Default: Story = {
  render: () => <ControlledSudo focusKey={0} />,
};

export const Error: Story = {
  render: () => (
    <ControlledSudo
      focusKey={1}
      again
      error="Senha sudo recusada. Tente novamente."
    />
  ),
};
