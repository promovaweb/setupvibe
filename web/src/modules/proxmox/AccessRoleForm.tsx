/** Forms of a group and of a role of Proxmox (spec 0101, T030); the privileges of a role are toggles, by area. */
import { Facts } from "../../components/data/DetailPanel.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { byArea, groupCreateRequest, groupSetRequest, roleCreateRequest, roleSetRequest, validateGroup, validateRole, type AccessPlan } from "./access.ts";
import { PrivilegeFacts } from "./AccessDetail.tsx";
import { ChangeTable, FormDialog, Section, TextField, useAccessForm, useChoices, type AccessFormProps } from "./AccessForm.tsx";
import { AccessOperation } from "./AccessOperation.tsx";
import { ToggleList } from "./ToggleList.tsx";

export interface GroupValues {
  name: string;
  comment: string;
}

export function AccessGroupForm({ connection, row, initial, onClose }: AccessFormProps<"group", GroupValues>) {
  const { t } = useI18n();
  const state = useAccessForm<GroupValues>({ name: row?.groupid ?? "", comment: row?.comment ?? "", ...initial }, (values) => validateGroup(values.name, values.comment, row !== undefined), onClose);
  const { values, planned } = state;
  const ask = (from: GroupValues) => (row ? groupSetRequest(connection, row, from.comment) : groupCreateRequest(connection, from.name, from.comment));
  if (planned) {
    const name = planned.name.trim();
    return (
      <AccessOperation
        title={t(row ? "pve.ac.changeOf" : "pve.ac.createOf", { name })}
        request={ask(planned)!}
        body={(plan) => (row ? <ChangeTable plan={plan} /> : <Section title={t("pve.ac.values")}><Facts rows={[["ID", name], [t("pve.ac.comment"), planned.comment.trim()]]} /></Section>)}
        done={t(row ? "pve.ac.done.edit.group" : "pve.ac.done.create.group", { name })}
        onEnd={state.end}
      />
    );
  }
  return (
    <FormDialog title={row ? t("pve.ac.editOf", { name: row.groupid }) : t("pve.ac.new.group")} state={state} editing={row !== undefined} ready={state.valid && ask(values) !== undefined} onSubmit={() => state.submit(values)}>
      {row ? null : <TextField state={state} value="name" label={t("pve.ac.name")} />}
      <TextField state={state} value="comment" label={t("pve.ac.comment")} help={t("pve.ac.h.comment")} />
    </FormDialog>
  );
}

export interface RoleValues {
  name: string;
  privileges: string[];
}

/** What a role gains and loses, or everything a new one has. */
export function RoleBody({ plan }: { plan: AccessPlan }) {
  const { t } = useI18n();
  if (plan.privs) return <Section title={t("pve.ac.privileges")}><PrivilegeFacts privileges={plan.privs} /></Section>;
  return (
    <>
      {plan.added?.length ? <Section title={t("pve.ac.added")}><PrivilegeFacts privileges={plan.added} /></Section> : null}
      {plan.removed?.length ? <Section title={t("pve.ac.removed")}><PrivilegeFacts privileges={plan.removed} /></Section> : null}
    </>
  );
}

export function AccessRoleForm({ connection, row, initial, read, onClose }: AccessFormProps<"role", RoleValues>) {
  const { t } = useI18n();
  const choices = useChoices(read, connection, ["roles"]);
  const state = useAccessForm<RoleValues>({ name: row?.roleid ?? "", privileges: row?.privs ?? [], ...initial }, (values) => validateRole(values.name, values.privileges, row !== undefined), onClose);
  const { values, planned } = state;
  const ask = (from: RoleValues) => (row ? roleSetRequest(connection, row, from.privileges) : roleCreateRequest(connection, from.name, from.privileges));
  if (planned) {
    const name = planned.name.trim();
    return <AccessOperation title={t(row ? "pve.ac.changeOf" : "pve.ac.createOf", { name })} request={ask(planned)!} body={(plan) => <RoleBody plan={plan} />} done={t(row ? "pve.ac.done.edit.role" : "pve.ac.done.create.role", { name })} onEnd={state.end} />;
  }
  const known = choices.data?.roles?.privileges ?? [];
  const areas = byArea([...new Set([...known, ...values.privileges])]);
  const wrong = state.message("privs");
  return (
    <FormDialog title={row ? t("pve.ac.editOf", { name: row.roleid }) : t("pve.ac.new.role")} state={state} editing={row !== undefined} ready={state.valid && ask(values) !== undefined} choices={choices} onSubmit={() => state.submit(values)}>
      {row ? null : <TextField state={state} value="name" label={t("pve.ac.name")} help={t("pve.ac.h.roleName")} />}
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <h3 className="font-medium">{t("pve.ac.privileges")}</h3>
        <span role="status" className={wrong ? "text-error" : "text-ink-2 tabular-nums"}>
          {wrong ?? t("pve.ac.count", { n: values.privileges.length, total: known.length })}
        </span>
      </div>
      {/* Columns, so a short area does not leave a gap beside a long one. */}
      <div className="gap-x-4 sm:columns-2">
        {areas.map(({ area, privileges }) => (
          <div key={area} className="mb-4 break-inside-avoid">
            <ToggleList
              label={area}
              aside={t("pve.ac.count", { n: privileges.filter((privilege) => values.privileges.includes(privilege)).length, total: privileges.length })}
              options={privileges.map((privilege) => ({ value: privilege, label: privilege }))}
              value={values.privileges}
              onToggle={(privilege, on) => {
                state.leaveField("privs");
                state.set({ privileges: on ? [...values.privileges, privilege] : values.privileges.filter((name) => name !== privilege) });
              }}
            />
          </div>
        ))}
      </div>
    </FormDialog>
  );
}
