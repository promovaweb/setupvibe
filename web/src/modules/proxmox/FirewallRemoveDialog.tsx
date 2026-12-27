/** Removal of a rule, a group, an alias, an IP set or one of its entries (spec 0102, T031): the plan lists what goes along, what is in use is refused with the places, and an IP set with entries waits for one more confirmation. */
import { useId, type ReactNode } from "react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { removeRequest, type FirewallPlan, type FirewallRemoval, type FirewallScope } from "./firewall.ts";
import { ObjectFacts } from "./FirewallForms.tsx";
import { FirewallOperation } from "./FirewallOperation.tsx";
import { RuleFacts, RuleLine } from "./FirewallParts.tsx";
import { Meta } from "./Meta.tsx";

function Along({ items }: { items: readonly ReactNode[] }) {
  const { t } = useI18n();
  const id = useId();
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-1.5">
      <h3 id={id} className="text-sm font-medium">{t("pve.fw.goes")}</h3>
      <ul aria-labelledby={id} className="flex flex-col gap-2 text-sm">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

/** What the person reads before confirming. */
export function FirewallRemovalBody({ removal, plan }: { removal: FirewallRemoval; plan: FirewallPlan }) {
  const { t } = useI18n();
  if (removal.kind === "rule") return <RuleFacts rule={plan.rule ?? removal.row} />;
  if (removal.kind === "entry") return <ObjectFacts kind="entry" plan={plan} />;
  return (
    <>
      <Facts rows={[[t("pve.fw.name"), removal.name], ...(plan.cidr ? [[t("pve.fw.address"), <span className="num">{plan.cidr}</span>] as const] : [])]} />
      <Along items={[...(plan.rules ?? []).map((rule) => <RuleLine rule={rule} />), ...(plan.entries ?? []).map((entry) => <Meta items={[<span className="num">{entry.cidr}</span>, entry.nomatch ? t("pve.fw.nomatch") : null, entry.comment && <span className="text-ink-2">{entry.comment}</span>]} />)]} />
    </>
  );
}

interface FirewallRemoveDialogProps {
  connection: string;
  removal: FirewallRemoval;
  onManagement?(scope: FirewallScope): void;
  onClose(changed: boolean): void;
}

export function FirewallRemoveDialog({ connection, removal, onManagement, onClose }: FirewallRemoveDialogProps) {
  const { t } = useI18n();
  const name = removal.kind === "rule" ? "" : removal.kind === "entry" ? removal.entry.cidr : removal.name;
  const rule = removal.kind === "rule" ? t("pve.fw.removeRule", { pos: removal.row.pos }) : "";
  const title = removal.kind !== "rule" ? t("pve.fw.remove", { name }) : removal.scope.kind === "group" ? t("pve.fw.ruleInGroup", { title: rule, name: removal.scope.group }) : rule;
  return (
    <FirewallOperation
      title={title}
      destructive
      name={name}
      sends={removal.kind === "ipset" ? "force" : "allow-lockout"}
      request={removeRequest(connection, removal)}
      body={(plan) => <FirewallRemovalBody removal={removal} plan={plan} />}
      done={removal.kind === "rule" ? t("pve.fw.done.removeRule") : removal.kind === "entry" ? t("pve.fw.done.entryOut", { cidr: name, name: removal.name }) : t("pve.fw.done.remove", { name })}
      onManagement={onManagement}
      onEnd={(end) => onClose(end !== "cancelled")}
    />
  );
}
