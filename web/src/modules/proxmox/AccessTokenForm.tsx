/**
 * Form of an API token of Proxmox (spec 0101, T030). A new one goes by its own
 * route, whose answer has the secret once: it is shown in that dialog and
 * nowhere else, or goes straight to the vault as a new connection.
 */
import { KeyRound } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxTokenCreated } from "../../lib/types.ts";
import { newToken, tokenBody, tokenCreateRequest, tokenSetRequest, tokenValues, validateToken, type TokenValues } from "./access.ts";
import { ChangeTable, ExpiryFields, FormDialog, Section, TextField, useAccessForm, useChoices, type AccessFormProps } from "./AccessForm.tsx";
import { Expires } from "./AccessList.tsx";
import { AccessCreation, AccessNotices, AccessOperation, TokenSecret } from "./AccessOperation.tsx";

export function AccessTokenForm({ connection, row, initial, read, calls, onClose }: AccessFormProps<"token", TokenValues>) {
  const { t } = useI18n();
  const choices = useChoices(read, connection, row ? [] : ["users"]);
  const state = useAccessForm<TokenValues>({ ...(row ? tokenValues(row) : newToken()), ...initial }, (values) => validateToken(values, row !== undefined), onClose);
  const { values, planned } = state;

  if (planned) {
    if (row) {
      return <AccessOperation title={t("pve.ac.changeOf", { name: row.tokenid })} request={tokenSetRequest(connection, row, planned)!} body={(plan) => <ChangeTable plan={plan} />} done={t("pve.ac.done.edit.token", { name: row.tokenid })} onEnd={state.end} />;
    }
    const body = tokenBody(planned);
    const tokenid = `${body.userid}!${body.name}`;
    return (
      <AccessCreation
        title={t("pve.ac.createOf", { name: tokenid })}
        send={(dryRun) => calls.token(connection, { ...body, ...(dryRun ? { dry_run: true } : {}) })}
        command={tokenCreateRequest(connection, body)}
        body={(plan) => <NewTokenBody plan={plan} />}
        done={t("pve.ac.done.create.token", { name: tokenid })}
        result={(answer) => <TokenResult answer={answer} />}
        next={(answer) =>
          answer.hint ? (
            <Button onClick={() => onClose(true, answer.tokenid)}>
              <KeyRound size={16} aria-hidden="true" />
              {t("pve.ac.new.permission")}
            </Button>
          ) : null
        }
        once
        onField={(field, message) => {
          if (!["userid", "name", "comment", "expire", "save_connection"].includes(field)) return false;
          state.refuse(field, message);
          return true;
        }}
        onEnd={state.end}
      />
    );
  }

  return (
    <FormDialog title={row ? t("pve.ac.editOf", { name: row.tokenid }) : t("pve.ac.new.token")} state={state} editing={row !== undefined} ready={state.valid && (!row || tokenSetRequest(connection, row, values) !== undefined)} choices={choices} onSubmit={() => state.submit(values)}>
      <div className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
        {row ? null : (
          <>
            <Field label={t("pve.ac.userid")} error={state.message("userid")} className="min-w-0">
              {(tie) => (
                <Select {...tie} name="userid" value={values.userid} onChange={(event) => state.set({ userid: event.target.value }, "userid")} onBlur={() => state.leaveField("userid")}>
                  <option value="">{t("pve.ac.choose")}</option>
                  {choices.data?.users?.users.map(({ userid }) => (
                    <option key={userid} value={userid}>
                      {userid}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <TextField state={state} value="name" label={t("pve.ac.name")} help={t("pve.ac.h.tokenName")} />
          </>
        )}
        <div className="min-w-0 sm:col-span-2">
          <TextField state={state} value="comment" label={t("pve.ac.comment")} help={t("pve.ac.h.comment")} />
        </div>
      </div>
      <SwitchRow label={t("pve.ac.privsep")} help={t("pve.ac.privsepHelp")} checked={values.privsep} onCheckedChange={(privsep) => state.set({ privsep })} />
      <ExpiryFields state={state} />
      {row ? null : (
        <div className="flex flex-col gap-2.5">
          <SwitchRow label={t("pve.ac.save")} help={t("pve.ac.saveHelp")} checked={values.save} onCheckedChange={(save) => state.set({ save }, "save_connection")} />
          {values.save ? <TextField state={state} value="saveName" field="save_connection" label={t("pve.ac.saveName")} /> : null}
        </div>
      )}
    </FormDialog>
  );
}

export function NewTokenBody({ plan }: { plan: ProxmoxTokenCreated["plan"] }) {
  const { t } = useI18n();
  return (
    <>
      <AccessNotices warning={plan.warning} />
      <Section title={t("pve.ac.values")}>
        <Facts
          rows={[
            [t("pve.ac.userid"), plan.userid],
            [t("pve.ac.comment"), plan.comment],
            [t("pve.ac.privileges"), t(plan.privsep ? "pve.ac.separate" : "pve.ac.inherited")],
            [t("pve.ac.expire"), <Expires day={plan.expire} />],
            ...(plan.saveConnection ? [[t("pve.ac.savesAs"), plan.saveConnection] as const] : []),
          ]}
        />
      </Section>
    </>
  );
}

/** The secret, or the connection that has it, and what the token still needs. */
export function TokenResult({ answer }: { answer: ProxmoxTokenCreated }) {
  const { t } = useI18n();
  return (
    <>
      {answer.savedConnection ? <p>{t("pve.ac.savedAs", { name: answer.savedConnection })}</p> : null}
      {answer.secret ? <TokenSecret value={answer.secret} /> : null}
      {answer.hint ? <p>{t("pve.ac.noPower")}</p> : null}
    </>
  );
}
