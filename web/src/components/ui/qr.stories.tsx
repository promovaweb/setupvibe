/** Storybook stories for QrCode (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { QrCode } from "./qr.tsx";

const meta: Meta<typeof QrCode> = {
  title: "UI/QrCode",
  component: QrCode,
};

export default meta;
type Story = StoryObj<typeof QrCode>;

export const Default: Story = {
  args: {
    value: "setupvibe://connect/vps-01:7373",
    label: "QR code de acesso local",
    className: "size-36 rounded-md border border-rule",
  },
};
