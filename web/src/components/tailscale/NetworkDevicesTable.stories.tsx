/** Storybook stories for NetworkDevicesTable (spec 0117, T041). */
import type { Meta, StoryObj } from "@storybook/react";
import { NetworkDevicesTable } from "./NetworkDevicesTable.tsx";

const meta: Meta<typeof NetworkDevicesTable> = {
  title: "Tailscale/NetworkDevicesTable",
  component: NetworkDevicesTable,
};

export default meta;
type Story = StoryObj<typeof NetworkDevicesTable>;

export const Default: Story = {
  args: {
    devices: [
      {
        id: "dev-self-01",
        name: "srv-painel",
        tags: ["tag:setupvibe"],
        user: "tagged-devices",
        lastSeen: null,
        connected: true,
        keyExpiry: null,
        keyExpiryDisabled: true,
        updateAvailable: false,
        authorized: true,
        addresses: ["100.64.0.10"],
        os: "linux",
        clientVersion: "1.104.6",
        self: true,
      },
      {
        id: "dev-web-02",
        name: "srv-web-02",
        tags: ["tag:setupvibe"],
        user: "tagged-devices",
        lastSeen: "2026-12-29T07:50:00.000Z",
        connected: false,
        keyExpiry: "2027-01-05T12:00:00.000Z",
        keyExpiryDisabled: false,
        updateAvailable: true,
        authorized: false,
        addresses: ["100.64.0.22"],
        os: "linux",
        clientVersion: "1.98.0",
        self: false,
      },
    ],
  },
};
