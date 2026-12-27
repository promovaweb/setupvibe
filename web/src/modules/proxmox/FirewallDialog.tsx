/**
 * The dialogs that create and change what the firewall of Proxmox has (spec
 * 0102, T030): the form of what was asked and, sent, its plan in its place. The
 * order of a rule and its switch, which have no form, go straight to a plan.
 */
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxFirewallRule, ProxmoxFirewallSummary } from "../../lib/types.ts";
import { moveRequest, toggleRequest, type FirewallItem, type FirewallScope, type ReadFirewall, type RuleScope } from "./firewall.ts";
import type { ObjectKind, RuleValues } from "./firewall-form.ts";
import { FirewallMoveForm, FirewallObjectForm, FirewallOptionsForm } from "./FirewallForms.tsx";
import { FirewallOperation } from "./FirewallOperation.tsx";
import { FirewallChanges, NewOrder } from "./FirewallParts.tsx";
import { FirewallRuleForm } from "./FirewallRuleForm.tsx";

/** What was asked of the section; a change of a rule carries the digest of the list it was chosen from. */
export type FirewallAsk =
  | { action: "rule"; scope: RuleScope; row?: ProxmoxFirewallRule; digest?: string | null; initial?: Partial<RuleValues> }
  | { action: "object"; scope: FirewallScope; kind: ObjectKind; item?: Extract<FirewallItem, { kind: "group" | "alias" }>; /** IP set that gets the entry. */ set?: string }
  | { action: "options"; scope: FirewallScope; now: ProxmoxFirewallSummary }
  | { action: "toggle"; scope: RuleScope; row: ProxmoxFirewallRule; digest: string | null }
  | { action: "move"; scope: RuleScope; row: ProxmoxFirewallRule; digest: string | null; count: number; /** Without it, the form asks where to. */ to?: number };

export interface FirewallDialogProps {
  connection: string;
  ask: FirewallAsk;
  read: ReadFirewall;
  /** Opens the form of the rule that lets in who manages the server. */
  onManagement?(scope: FirewallScope): void;
  onClose(changed: boolean): void;
}

export function FirewallDialog({ connection, ask, read, onManagement, onClose }: FirewallDialogProps) {
  const { t } = useI18n();
  const common = { connection, onManagement, onClose };
  if (ask.action === "rule") return <FirewallRuleForm {...common} {...ask} read={read} />;
  if (ask.action === "object") return <FirewallObjectForm {...common} {...ask} />;
  if (ask.action === "options") return <FirewallOptionsForm {...common} {...ask} />;
  const { scope, row, digest } = ask;
  const titled = (title: string) => (scope.kind === "group" ? t("pve.fw.ruleInGroup", { title, name: scope.group }) : title);
  const end = (how: "cancelled" | "failed" | "done") => onClose(how !== "cancelled");
  if (ask.action === "toggle") {
    return (
      <FirewallOperation
        title={titled(t(row.enabled ? "pve.fw.off.rule" : "pve.fw.on.rule", { pos: row.pos }))}
        request={toggleRequest(connection, scope, row, digest)}
        body={(plan) => <FirewallChanges plan={plan} about="rule" />}
        done={t("pve.fw.done.changeRule")}
        onManagement={onManagement}
        onEnd={end}
      />
    );
  }
  const title = titled(t("pve.fw.move", { pos: row.pos }));
  if (ask.to === undefined) return <FirewallMoveForm {...common} {...ask} title={title} />;
  return <FirewallOperation title={title} request={moveRequest(connection, scope, row.pos, ask.to, digest)} body={(plan) => <NewOrder plan={plan} />} done={t("pve.fw.done.moveRule")} onManagement={onManagement} onEnd={end} />;
}

