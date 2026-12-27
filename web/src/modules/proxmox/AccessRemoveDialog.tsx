/** Removal of a user, a group, a role or a token, and of a permission (spec 0101, T031): the plan lists what goes along, and what touches this connection waits for one more confirmation. */
import { useId } from "react";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxAclEntry } from "../../lib/types.ts";
import { itemName, removeRequest, rolePlaces, type AccessItem, type AccessPlan } from "./access.ts";
import { AccessOperation } from "./AccessOperation.tsx";
import { Meta } from "./Meta.tsx";
import { ItemFacts } from "./AccessDetail.tsx";

function Along({ title, items }: { title: string; items: readonly React.ReactNode[] }) {
  const id = useId();
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-1.5">
      <h3 id={id} className="text-sm font-medium">{title}</h3>
      <ul aria-labelledby={id} className="flex flex-col gap-1 text-sm">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

/** What the person reads before confirming. */
export function AccessRemovalBody({ item, plan }: { item: AccessItem; plan: AccessPlan }) {
  const { t } = useI18n();
  const place = ({ path, roleid, subject }: ProxmoxAclEntry) => <Meta items={[<span className="font-medium">{path}</span>, roleid, <span className="text-ink-2">{subject}</span>]} />;
  return (
    <>
      <ItemFacts item={item} />
      <Along title={t("pve.ac.goesTokens")} items={plan.tokens ?? []} />
      <Along title={t("pve.ac.goes")} items={(plan.permissions ?? []).map(place)} />
      {item.kind === "group" && plan.members?.length ? <p>{t("pve.ac.stays")}</p> : null}
    </>
  );
}

/** Why a plan was refused, with the permissions when they are the reason. */
export function AccessRefusal({ name, message }: { name: string; message: string }) {
  const { t } = useI18n();
  const places = rolePlaces(message);
  if (!places) return <p>{message}</p>;
  return (
    <>
      <p>{t("pve.ac.inUse", { name })}</p>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {places.map((place) => (
          <li key={place}>{place}</li>
        ))}
      </ul>
    </>
  );
}

interface AccessRemoveDialogProps {
  connection: string;
  item: AccessItem;
  onClose(changed: boolean): void;
}

export function AccessRemoveDialog({ connection, item, onClose }: AccessRemoveDialogProps) {
  const { t } = useI18n();
  const name = itemName(item);
  const permission = item.kind === "permission" ? item.row : undefined;
  return (
    <AccessOperation
      title={permission ? t("pve.ac.revokeFrom", { name: permission.subject }) : t("pve.ac.removeOf", { name })}
      destructive
      request={removeRequest(connection, item)}
      body={(plan) => <AccessRemovalBody item={item} plan={plan} />}
      refusal={(message) => <AccessRefusal name={name} message={message} />}
      done={permission ? t("pve.ac.done.revoke", { name: permission.subject, role: permission.roleid, path: permission.path }) : t(`pve.ac.done.remove.${item.kind}`, { name })}
      onEnd={(end) => onClose(end !== "cancelled")}
    />
  );
}
