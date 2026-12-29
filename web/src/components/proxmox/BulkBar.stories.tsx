/** Storybook stories for BulkBar (spec 0108). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { BulkBar, GroupActions } from "../../modules/proxmox/BulkBar.tsx";

const none = () => undefined;

const meta: Meta<typeof BulkBar> = {
  title: "Proxmox/BulkBar",
  component: BulkBar,
  decorators: [withMockService({ edition: "server" })],
  args: { count: 2, onAction: none, onTag: none, onClear: none },
};

export default meta;
type Story = StoryObj<typeof BulkBar>;

/** Two machines marked: the five actions, the tag and Clear selection. */
export const Default: Story = {};

export const OneMarked: Story = { args: { count: 1 } };

/** On the page of a pool, Take out of the pool appears. */
export const InPool: Story = { args: { pool: "producao", onDrop: none } };

/** Nothing marked: the line that says how to start. */
export const NothingMarked: Story = { render: () => <GroupActions connection="casa" marked={[]} onClear={none} onChanged={none} /> };
