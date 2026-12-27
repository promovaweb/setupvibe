/** Storybook stories for SnippetSection (spec 0104). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster, proxmoxFiles, proxmoxImageTargets, proxmoxSnippetContent, proxmoxSnippets, pveSnippetPath, type ProxmoxFilesSample } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ProxmoxSnippet } from "../../lib/types.ts";
import { SnippetDetail } from "../../modules/proxmox/SnippetDetail.tsx";
import { SnippetSection, type LoadSnippets } from "../../modules/proxmox/SnippetSection.tsx";

const reads = (files: ProxmoxFilesSample): LoadSnippets => ({ snippets: async () => proxmoxSnippets(files), targets: async () => proxmoxImageTargets(files), content: async (_connection, volume) => proxmoxSnippetContent(files, volume)! });
const failing = (status: number, kind: string): LoadSnippets => ({
  ...reads(proxmoxFiles()),
  snippets: async () => {
    throw new ApiError(status, kind, "story", undefined, undefined, { kind });
  },
});
const close = () => undefined;
const [used] = proxmoxFiles().snippets as [ProxmoxSnippet];
const detail = { connection: "casa", snippet: used, closeHref: "/proxmox", turn: 0, onEdit: close, onRemove: close };

const meta: Meta<typeof SnippetSection> = {
  title: "Proxmox/SnippetSection",
  component: SnippetSection,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", mode: "local", places: proxmoxCluster(), onChanged: close, load: reads(proxmoxFiles()) },
};

export default meta;
type Story = StoryObj<typeof SnippetSection>;

/** The files of a server, with the machines that use each one. */
export const Default: Story = {};

/** The open file, with its content masked by the service. */
export const Detail: Story = { render: () => <SnippetDetail {...detail} load={reads(proxmoxFiles()).content} /> };

/** By a token the path on the server takes the place of the content, and Edit is off with the reason. */
export const DetailByToken: Story = {
  render: () => (
    <SnippetDetail
      {...detail}
      load={async () => {
        throw new ApiError(409, "conflict", "story", undefined, undefined, { path: pveSnippetPath(used.name) });
      }}
    />
  ),
};

export const ByToken: Story = { args: { mode: "api" } };

export const Empty: Story = { args: { load: reads(proxmoxFiles({ snippets: [] })) } };

export const NoStorage: Story = { args: { load: reads(proxmoxFiles({ snippets: [], targets: [] })) } };

/** A machine could not be read, so it may use one of the files too. */
export const NotAllRead: Story = { args: { load: reads(proxmoxFiles({ unchecked: [101] })) } };

export const Loading: Story = { args: { load: { ...reads(proxmoxFiles()), snippets: () => new Promise<never>(close) } } };

export const Error: Story = { args: { load: failing(502, "timeout") } };

export const Forbidden: Story = { args: { load: failing(403, "forbidden") } };
