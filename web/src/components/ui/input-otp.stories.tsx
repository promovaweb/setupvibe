/** Storybook stories for InputOTP (spec 0082, T007). */
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "./input-otp.tsx";

function ControlledOtp() {
  const [value, setValue] = useState("4829");
  return (
    <div className="max-w-xs">
      <InputOTP maxLength={6} value={value} onChange={setValue} aria-label="Código de 6 dígitos">
        <InputOTPGroup>
          {Array.from({ length: 6 }, (_, index) => (
            <InputOTPSlot key={index} index={index} />
          ))}
        </InputOTPGroup>
      </InputOTP>
    </div>
  );
}

const meta: Meta<typeof InputOTP> = {
  title: "UI/InputOTP",
  component: InputOTP,
};

export default meta;
type Story = StoryObj<typeof InputOTP>;

export const Default: Story = {
  render: () => <ControlledOtp />,
};
