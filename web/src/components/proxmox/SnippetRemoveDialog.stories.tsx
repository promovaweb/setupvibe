/** Storybook stories for SnippetRemoveDialog (spec 0104). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster, proxmoxFiles } from "../../../tests/modules/fixtures.ts";
import type { ProxmoxSnippet } from "../../lib/types.ts";
import { snippetRemoveRequest } from "../../modules/proxmox/files.ts";
import { REMOVE_WORDS, SnippetRemoveBody, SnippetRemoveDialog } from "../../modules/proxmox/SnippetRemoveDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const close = () => undefined;
const [used, , free] = proxmoxFiles().snippets as [ProxmoxSnippet, ProxmoxSnippet, ProxmoxSnippet];
const view = (snippet: ProxmoxSnippet) => ({ title: `Remover ${snippet.name}`, destructive: true, command: snippetRemoveRequest("casa", snippet, false), onClose: close });

const meta: Meta<typeof SnippetRemoveDialog> = {
  title: "Proxmox/SnippetRemoveDialog",
  component: SnippetRemoveDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", snippet: free, guests: proxmoxCluster().guests, onClose: close },
};

export default meta;
type Story = StoryObj<typeof SnippetRemoveDialog>;

/** The plan of a file that no machine uses. */
export const Default: Story = {
  render: () => (
    <StorageOperationView {...view(free)} phase="plan">
      <SnippetRemoveBody snippet={free} usedBy={[]} unchecked="" />
    </StorageOperationView>
  ),
};

/** With machines that use it, the button waits for the switch. */
export const InUse: Story = {
  render: () => (
    <StorageOperationView {...view(used)} phase="plan" force={{ on: false, onChange: close }} words={REMOVE_WORDS}>
      <SnippetRemoveBody snippet={used} usedBy={used.usedBy} unchecked="" />
    </StorageOperationView>
  ),
};
