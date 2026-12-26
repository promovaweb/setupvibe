/** Storybook stories for GuestList (spec 0090). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxConnection } from "../../../tests/modules/fixtures.ts";
import { GuestList } from "../../modules/proxmox/GuestList.tsx";
import { guestRows } from "../../modules/proxmox/model.ts";

const meta: Meta<typeof GuestList> = {
  title: "Proxmox/GuestList",
  component: GuestList,
  decorators: [withMockService({ edition: "server" })],
};

export default meta;
type Story = StoryObj<typeof GuestList>;

const rows = guestRows([proxmoxConnection()]);
const onAction = () => undefined;

export const Default: Story = {
  args: { rows, onAction },
};

export const SeveralServers: Story = {
  args: { rows, servers: true, onAction },
};

export const Empty: Story = {
  args: { rows: [], onAction },
};

/** Guests whose node does not answer: no reading and no action. */
export const Error: Story = {
  args: { rows: rows.filter((guest) => guest.status === "unknown"), onAction },
};
