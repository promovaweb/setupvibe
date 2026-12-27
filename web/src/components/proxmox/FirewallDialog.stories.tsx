/** Storybook stories for FirewallDialog (spec 0102). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxFirewall, proxmoxFirewallRead } from "../../../tests/modules/fixtures.ts";
import type { ProxmoxFirewallReads } from "../../lib/types.ts";
import { CLUSTER, type ReadFirewall } from "../../modules/proxmox/firewall.ts";
import { managementRule } from "../../modules/proxmox/firewall-form.ts";
import { FirewallDialog } from "../../modules/proxmox/FirewallDialog.tsx";

const sample = proxmoxFirewall();
const list = (resource: string) => proxmoxFirewallRead(sample, resource, undefined, new URLSearchParams(), "casa");
const read = (async (_connection, resource) => list(resource)) as ReadFirewall;
const { rules, digest } = list("rules") as ProxmoxFirewallReads["rules"];
const { firewall } = list("summary") as ProxmoxFirewallReads["summary"];

const meta: Meta<typeof FirewallDialog> = {
  title: "Proxmox/FirewallDialog",
  component: FirewallDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", ask: { action: "rule", scope: CLUSTER }, read, onManagement: () => undefined, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof FirewallDialog>;

/** A new rule, with the warning that it accepts from anywhere. */
export const Default: Story = {};

/** The rule that lets in who manages the server, as the refused plan opens it. */
export const ManagementRule: Story = { args: { ask: { action: "rule", scope: CLUSTER, initial: managementRule("Gerência do Proxmox") } } };

export const UseGroup: Story = { args: { ask: { action: "rule", scope: CLUSTER, initial: { kind: "group", group: "web" } } } };

export const EditRule: Story = { args: { ask: { action: "rule", scope: CLUSTER, row: rules[3]!, digest } } };

export const MoveRule: Story = { args: { ask: { action: "move", scope: CLUSTER, row: rules[1]!, digest, count: rules.length } } };

export const NewAlias: Story = { args: { ask: { action: "object", scope: CLUSTER, kind: "alias" } } };

export const NewEntry: Story = { args: { ask: { action: "object", scope: CLUSTER, kind: "entry", set: "gerencia" } } };

export const Options: Story = { args: { ask: { action: "options", scope: CLUSTER, now: firewall } } };
