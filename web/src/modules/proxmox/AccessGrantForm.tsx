/** Form of a permission of Proxmox (spec 0101, T030): a path, a role with its privileges at sight and who gets it. Of an existing one, only whether it propagates changes. */
import { useId } from "react";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxAclEntry, ProxmoxSubjectType } from "../../lib/types.ts";
import { grantRequest, newGrant, pathOptions, validateGrant, type AccessPlan, type GrantValues } from "./access.ts";
import { ItemFacts } from "./AccessDetail.tsx";
import { FormDialog, Section, useAccessForm, useChoices, type AccessFormProps } from "./AccessForm.tsx";
import { AccessOperation } from "./AccessOperation.tsx";
import { PrivilegeFacts } from "./AccessParts.tsx";
import { RadioCards } from "./RadioCards.tsx";

const TYPES: readonly ProxmoxSubjectType[] = ["user", "group", "token"];
const entryOf = ({ path, type, subject, roleid, propagate }: GrantValues): ProxmoxAclEntry => ({ path: path.trim(), type, subject, roleid, propagate, self: false });

/** The permission as it will be. */
export function GrantBody({ values, plan }: { values: GrantValues; plan: AccessPlan }) {
  const { t } = useI18n();
  return (
    <>
      <Section title={t("pve.ac.values")}>
        <ItemFacts item={{ kind: "permission", row: entryOf(values) }} />
      </Section>
      {plan.privs ? (
        <Section title={t("pve.ac.rolePrivileges")}>
          <PrivilegeFacts privileges={plan.privs} />
        </Section>
      ) : null}
    </>
  );
}

export function AccessGrantForm({ connection, places, row, initial, read, onClose }: AccessFormProps<"permission", GrantValues>) {
  const { t } = useI18n();
  const pathsId = useId();
  const choices = useChoices(read, connection, row ? [] : ["roles"], row ? [] : ["users", "groups", "tokens"]);
  const state = useAccessForm<GrantValues>({ ...newGrant(), ...row, ...initial }, (values) => (row ? {} : validateGrant(values)), onClose);
  const { values, planned } = state;
  if (planned) {
    return (
      <AccessOperation
        title={row ? t("pve.ac.changeOf", { name: row.path }) : t("pve.ac.grantTo", { name: planned.subject })}
        request={grantRequest(connection, planned)}
        body={(plan) => <GrantBody values={planned} plan={plan} />}
        done={t("pve.ac.done.grant", { name: planned.subject, role: planned.roleid, path: planned.path.trim() })}
        onEnd={state.end}
      />
    );
  }
  const propagate = <SwitchRow label={t("pve.ac.propagate")} help={t("pve.ac.propagateHelp")} checked={values.propagate} onCheckedChange={(on) => state.set({ propagate: on })} />;
  if (row) {
    return (
      <FormDialog title={t("pve.ac.editOf", { name: row.path })} state={state} editing ready={values.propagate !== row.propagate} onSubmit={() => state.submit(values)}>
        <ItemFacts item={{ kind: "permission", row }} />
        {propagate}
      </FormDialog>
    );
  }
  const { roles, users, groups, tokens } = choices.data ?? {};
  const lists: Record<ProxmoxSubjectType, string[]> = {
    user: users?.users.map((entry) => entry.userid) ?? [],
    group: groups?.groups.map((entry) => entry.groupid) ?? [],
    // A permission has no effect on a token that has the privileges of its user.
    token: tokens?.tokens.filter((entry) => entry.privsep).map((entry) => entry.tokenid) ?? [],
  };
  const { type, subject } = values;
  const offered = [...new Set([...lists[type], ...(subject ? [subject] : [])])];
  const role = roles?.roles.find((entry) => entry.roleid === values.roleid);
  return (
    <FormDialog title={t("pve.ac.new.permission")} state={state} editing={false} ready={state.valid} choices={choices} onSubmit={() => state.submit(values)}>
      <Field label={t("pve.ac.path")} help={t("pve.ac.h.path")} error={state.message("path")} className="min-w-0">
        {(tie) => <Input {...tie} name="path" list={pathsId} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="/vms/100" value={values.path} onChange={(event) => state.set({ path: event.target.value })} onBlur={() => state.leaveField("path")} />}
      </Field>
      <datalist id={pathsId}>
        {pathOptions(places).map((option) => (
          <option key={option.value} value={option.value} label={option.label} />
        ))}
      </datalist>
      <RadioCards label={t("pve.ac.who")} value={type} options={TYPES.map((value) => ({ value, label: t(`pve.ac.type.${value}`), help: t(`pve.ac.typeHelp.${value}`) }))} onChange={(next) => state.set({ type: next, subject: "" })} />
      <Field label={t(`pve.ac.type.${type}`)} help={offered.length ? undefined : t(`pve.ac.noChoice.${type}`)} error={state.message("subject")} className="min-w-0">
        {(tie) => (
          <Select {...tie} name="subject" value={subject} onChange={(event) => state.set({ subject: event.target.value })} onBlur={() => state.leaveField("subject")}>
            <option value="">{t("pve.ac.choose")}</option>
            {offered.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label={t("pve.ac.role")} error={state.message("role")} className="min-w-0">
        {(tie) => (
          <Select {...tie} name="role" value={values.roleid} onChange={(event) => state.set({ roleid: event.target.value })} onBlur={() => state.leaveField("role")}>
            <option value="">{t("pve.ac.choose")}</option>
            {roles?.roles.map(({ roleid }) => (
              <option key={roleid} value={roleid}>
                {roleid}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {role ? (
        <div className="rounded-md border border-rule bg-well px-3 py-2.5">
          <Section title={t("pve.ac.rolePrivileges")}>
            <PrivilegeFacts privileges={role.privs} />
          </Section>
        </div>
      ) : null}
      {propagate}
    </FormDialog>
  );
}
