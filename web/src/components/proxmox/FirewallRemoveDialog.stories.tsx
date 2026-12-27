/** Storybook stories for FirewallRemoveDialog (spec 0102). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxFirewall, proxmoxFirewallAnswer, proxmoxFirewallRead } from "../../../tests/modules/fixtures.ts";
import type { ProxmoxFirewallReads } from "../../lib/types.ts";
import { CLUSTER, removeRequest, type FirewallPlan, type FirewallRemoval } from "../../modules/proxmox/firewall.ts";
import { FirewallInUse, FirewallLockout, FirewallNotices, FORCE_WORDS, LOCKOUT_WORDS } from "../../modules/proxmox/FirewallOperation.tsx";
import { FirewallRemovalBody, FirewallRemoveDialog } from "../../modules/proxmox/FirewallRemoveDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxFirewall();
const close = () => undefined;
const { rules, digest } = proxmoxFirewallRead(sample, "rules", undefined, new URLSearchParams(), "casa") as ProxmoxFirewallReads["rules"];
const rule = (pos: number): FirewallRemoval => ({ kind: "rule", scope: CLUSTER, row: rules[pos]!, digest });
const named = (kind: "group" | "ipset", name: string): FirewallRemoval => ({ kind, scope: CLUSTER, name });

function Plan({ title, removal }: { title: string; removal: FirewallRemoval }) {
  const request = removeRequest("casa", removal);
  const plan = proxmoxFirewallAnswer(sample, request.command, request.args, request.options).plan as FirewallPlan;
  const inUse = Boolean(plan.usedBy?.length);
  const force = !inUse && (plan.needsAllowLockout || plan.needsForce) ? { on: false, onChange: close } : undefined;
  return (
    <StorageOperationView title={title} phase={inUse ? "refused" : "plan"} destructive words={plan.needsForce ? FORCE_WORDS : LOCKOUT_WORDS} command={request} force={force} onClose={close}>
      {inUse ? (
        <FirewallInUse name={"name" in removal ? removal.name : ""} plan={plan} />
      ) : (
        <>
          <FirewallLockout plan={plan} onManagement={close} />
          <FirewallNotices plan={plan} />
          <FirewallRemovalBody removal={removal} plan={plan} />
        </>
      )}
    </StorageOperationView>
  );
}

const meta: Meta<typeof FirewallRemoveDialog> = {
  title: "Proxmox/FirewallRemoveDialog",
  component: FirewallRemoveDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", removal: rule(4), onClose: close },
};

export default meta;
type Story = StoryObj<typeof FirewallRemoveDialog>;

/** The rule that goes. */
export const Default: Story = { render: () => <Plan title="Remover a regra 4" removal={rule(4)} /> };

/** The rule that covers the management: refused, with a way to create another. */
export const Management: Story = { render: () => <Plan title="Remover a regra 0" removal={rule(0)} /> };

/** A group in use, with the rules to take first. */
export const GroupInUse: Story = { render: () => <Plan title="Remover web" removal={named("group", "web")} /> };

export const IpsetInUse: Story = { render: () => <Plan title="Remover gerencia" removal={named("ipset", "gerencia")} /> };
