/** Storybook stories for SnippetDialog (spec 0104). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxFiles, proxmoxSnippetSaved, PVE_SNIPPET } from "../../../tests/modules/fixtures.ts";
import { SnippetDialog } from "../../modules/proxmox/SnippetDialog.tsx";

const files = proxmoxFiles();
const [used, , free] = files.snippets;
const targets = files.targets.filter((target) => target.contents.includes("snippets"));

const meta: Meta<typeof SnippetDialog> = {
  title: "Proxmox/SnippetDialog",
  component: SnippetDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", targets, onClose: () => undefined, save: async (connection, body) => proxmoxSnippetSaved(files, body, connection) },
};

export default meta;
type Story = StoryObj<typeof SnippetDialog>;

/** A new file. */
export const Default: Story = {};

export const Filled: Story = { args: { initial: { name: "novo.yaml", content: PVE_SNIPPET } } };

/** The button waits for a change. */
export const Edit: Story = { args: { targets: [], snippet: used, content: PVE_SNIPPET } };

/** A value the service hid has to be written again before the file is saved. */
export const EditHidden: Story = { args: { targets: [], snippet: free, content: files.contents[free!.volume] } };
