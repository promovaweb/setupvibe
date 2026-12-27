/**
 * Form of a user of Proxmox (spec 0101, T030). A new one always goes by its
 * own route, with or without a password; the password leaves the state of the
 * form as it is sent and waits in a ref for the confirmation, and a form that
 * comes back asks for it again. An existing user has no password here: it is
 * changed on the node.
 */
import { useEffect, useRef, useState } from "react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxUserCreated } from "../../lib/types.ts";
import { newUser, userBody, userCreateRequest, userSetRequest, userValues, validateUser, type UserValues } from "./access.ts";
import { ChangeTable, ExpiryFields, FormDialog, Section, TextField, useAccessForm, useChoices, type AccessFormProps } from "./AccessForm.tsx";
import { Enabled, Expires } from "./AccessList.tsx";
import { AccessCreation, AccessNotices, AccessOperation } from "./AccessOperation.tsx";
import { ToggleList } from "./ToggleList.tsx";

const FIELDS = ["userid", "password", "email", "firstname", "lastname", "groups", "expire", "comment"];

export function AccessUserForm({ connection, row, initial, read, calls, onClose }: AccessFormProps<"user", UserValues>) {
  const { t } = useI18n();
  const choices = useChoices(read, connection, row ? [] : ["realms"], ["groups"]);
  const realms = choices.data?.realms?.realms ?? [];
  const usual = (realms.find((entry) => entry.realm === "pve") ?? realms[0])?.realm ?? "";
  const storesPassword = (realm: string) => realms.find((entry) => entry.realm === realm)?.storesPassword ?? false;
  const filled = (values: UserValues) => ({ ...values, realm: values.realm || usual });
  const state = useAccessForm<UserValues>({ ...(row ? userValues(row) : newUser("")), ...initial, password: "" }, (values) => validateUser(filled(values), storesPassword(filled(values).realm), row !== undefined), onClose);
  const [again, setAgain] = useState(false);
  const secret = useRef<string | undefined>(undefined);
  // A closed dialog keeps no password.
  useEffect(() => () => void (secret.current = undefined), []);

  const values = filled(state.values);
  if (state.planned) {
    const { planned } = state;
    if (row) {
      return <AccessOperation title={t("pve.ac.changeOf", { name: row.userid })} request={userSetRequest(connection, row, planned)!} body={(plan) => <ChangeTable plan={plan} />} done={t("pve.ac.done.edit.user", { name: row.userid })} onEnd={state.end} />;
    }
    const body = userBody(planned);
    return (
      <AccessCreation
        title={t("pve.ac.createOf", { name: body.userid })}
        send={(dryRun) => {
          const password = secret.current;
          // The creation takes the password out of the page.
          if (!dryRun) secret.current = undefined;
          return calls.user(connection, { ...body, ...(password === undefined ? {} : { password }), ...(dryRun ? { dry_run: true } : {}) });
        }}
        command={userCreateRequest(connection, body, again)}
        body={(plan) => <NewUserBody plan={plan} />}
        done={t("pve.ac.done.create.user", { name: body.userid })}
        more={planned.groups.length ? undefined : t("pve.ac.more.user")}
        onField={(field, message) => {
          if (!FIELDS.includes(field)) return false;
          secret.current = undefined;
          state.refuse(field, message);
          return true;
        }}
        onEnd={(how) => {
          secret.current = undefined;
          state.end(how);
        }}
      />
    );
  }

  const groups = [...new Set([...(choices.data?.groups?.groups.map((group) => group.groupid) ?? []), ...values.groups])].sort();
  const send = () => {
    const password = storesPassword(values.realm) ? values.password : "";
    secret.current = password || undefined;
    setAgain(password !== "");
    state.set({ password: "" });
    state.submit({ ...values, password: "" });
  };
  return (
    <FormDialog title={row ? t("pve.ac.editOf", { name: row.userid }) : t("pve.ac.new.user")} state={state} editing={row !== undefined} ready={state.valid && (!row || userSetRequest(connection, row, values) !== undefined)} choices={choices} onSubmit={send}>
      {row ? (
        <div className="flex flex-col gap-2 text-sm text-ink-2">
          {["pve", "pam"].includes(row.realm) ? (
            <>
              <p>{t("pve.ac.h.passwordNode")}</p>
              <CopyCommand command={`pveum passwd ${row.userid}`} />
            </>
          ) : (
            <p>{t("pve.ac.h.passwordSystem")}</p>
          )}
        </div>
      ) : (
        <div className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
          <TextField state={state} value="user" field="userid" label={t("pve.ac.userid")} help={t("pve.ac.h.userid")} />
          <Field label={t("pve.ac.realm")} help={realms.find((entry) => entry.realm === values.realm)?.comment ?? t("pve.ac.h.realm")} className="min-w-0">
            {(tie) => (
              <Select {...tie} name="realm" value={values.realm} onChange={(event) => state.set({ realm: event.target.value, password: "" }, "userid")}>
                {realms.map(({ realm }) => (
                  <option key={realm} value={realm}>
                    {realm}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {storesPassword(values.realm) ? (
            <Field label={t("pve.ac.password")} help={t(again ? "pve.ac.h.again" : "pve.ac.h.password")} error={state.message("password")} className="min-w-0 sm:col-span-2">
              {(tie) => <Input {...tie} name="password" type="password" autoComplete="new-password" value={values.password} onChange={(event) => state.set({ password: event.target.value }, "password")} onBlur={() => state.leaveField("password")} />}
            </Field>
          ) : null}
        </div>
      )}
      <div className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
        <TextField state={state} value="firstname" label={t("pve.ac.firstname")} />
        <TextField state={state} value="lastname" label={t("pve.ac.lastname")} />
        <TextField state={state} value="email" type="email" label={t("pve.ac.email")} />
        <TextField state={state} value="comment" label={t("pve.ac.comment")} help={t("pve.ac.h.comment")} />
      </div>
      {groups.length ? (
        <ToggleList
          label={t("pve.ac.groups")}
          help={t("pve.ac.h.groups")}
          error={state.message("groups")}
          options={groups.map((group) => ({ value: group, label: group }))}
          value={values.groups}
          onToggle={(group, on) => state.set({ groups: on ? [...values.groups, group] : values.groups.filter((name) => name !== group) }, "groups")}
        />
      ) : (
        <p className="text-sm text-ink-2">{t("pve.ac.h.noGroups")}</p>
      )}
      <ExpiryFields state={state} />
      <SwitchRow label={t("pve.ac.enabled")} help={t(row?.protected ? "pve.ac.enabledProtected" : "pve.ac.enabledHelp")} checked={values.enabled} disabled={row?.protected && row.enabled} onCheckedChange={(enabled) => state.set({ enabled })} />
    </FormDialog>
  );
}

/** The plan of a new user: of the password, only whether there is one. */
export function NewUserBody({ plan }: { plan: ProxmoxUserCreated["plan"] }) {
  const { t } = useI18n();
  return (
    <>
      <AccessNotices warning={[plan.warning, plan.note].filter(Boolean).join(" ")} />
      <Section title={t("pve.ac.values")}>
        <Facts
          rows={[
            [t("pve.ac.realm"), plan.realm],
            [t("pve.ac.password"), t(plan.password ? "pve.ac.passwordSet" : "pve.ac.passwordNone")],
            [t("pve.ac.name"), [plan.firstname, plan.lastname].filter(Boolean).join(" ")],
            [t("pve.ac.email"), plan.email],
            [t("pve.ac.groups"), plan.groups.join(", ")],
            [t("pve.ac.expire"), <Expires day={plan.expire} />],
            [t("pve.ac.state"), <Enabled on={plan.enabled} />],
            [t("pve.ac.comment"), plan.comment],
          ]}
        />
      </Section>
    </>
  );
}
