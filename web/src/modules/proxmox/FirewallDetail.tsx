/**
 * Shared types for Proxmox firewall item details (spec 0102, spec 0111).
 * Full-page detail lives in `FirewallDetailPage.tsx`.
 */
import type { api } from "../../lib/api.ts";
import type { ProxmoxFirewallRule } from "../../lib/types.ts";
import type { RuleScope } from "./firewall.ts";

/** The reads of one group and of one IP set; the stories give their own. */
export interface LoadFirewallItem {
  group: typeof api.proxmoxFirewallGroup;
  ipset: typeof api.proxmoxFirewallIpset;
}

/** What the detail page opens for a rule, which may be of a level or of a group. */
export interface RuleAsks {
  onEdit(scope: RuleScope, rule: ProxmoxFirewallRule, digest: string | null): void;
  onToggle(scope: RuleScope, rule: ProxmoxFirewallRule, digest: string | null): void;
  onMove(scope: RuleScope, rule: ProxmoxFirewallRule, digest: string | null, count: number, to?: number): void;
  onRemove(scope: RuleScope, rule: ProxmoxFirewallRule, digest: string | null): void;
}
