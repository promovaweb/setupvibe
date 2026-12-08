/**
 * Form of a new Linux account, in a side panel (spec 0034, FR-004): name,
 * permission, password twice and an optional SSH public key. Invalid data
 * never leaves the browser. A valid form becomes the request of
 * `user create`: the password goes as a one-time secret, sent only with the
 * confirmed run, and the plan shows `--password-stdin` in its place.
 */
import { ListChecks } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { oneTimeSecret } from "../../lib/operations.ts";
import { validateAccount, type NewAccount, type Permission } from "./model.ts";

const PERMISSIONS: ReadonlyArray<{ value: Permission; label: string }> = [
  { value: "none", label: "accounts.none" },
  { value: "sudo", label: "accounts.sudo" },
  { value: "nopasswd", label: "accounts.nopasswd" },
];

export function CreateUserForm({ onClose, onPlan }: { onClose(): void; onPlan(ask: OperationAsk): void }) {
  const { t } = useI18n();
  const [account, setAccount] = useState<NewAccount>({ name: "", permission: "none", password: "", repeat: "", sshKey: "" });
  const [errors, setErrors] = useState<ReturnType<typeof validateAccount>>({});
  const set = (change: Partial<NewAccount>) => setAccount((current) => ({ ...current, ...change }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validateAccount(account);
    setErrors(found);
    if (Object.keys(found).length) return;
    const key = account.sshKey.trim();
    onPlan({
      title: t("users.op.create", { name: account.name }),
      done: t("accounts.created", { name: account.name }),
      request: {
        command: ["user", "create"],
        args: [account.name],
        options: { ...(account.permission === "sudo" ? { sudo: true as const } : {}), ...(account.permission === "nopasswd" ? { nopasswd: true as const } : {}), ...(key ? { "ssh-key": key } : {}) },
        secret: oneTimeSecret(account.password),
      },
    });
  };

  return (
    <Dialog variant="side" title={t("accounts.new")} onClose={onClose} closeLabel={t("detail.close")}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-3">
        <Field label={t("users.f.name")} help={t("users.f.nameHelp")} error={errors.name ? t(errors.name) : undefined}>
          {(field) => <Input {...field} autoComplete="off" autoCapitalize="none" spellCheck={false} value={account.name} onChange={(event) => set({ name: event.target.value })} />}
        </Field>
        <fieldset className="flex flex-col gap-2 pb-3">
          <legend className="pb-1 text-sm font-medium">{t("users.f.permission")}</legend>
          {PERMISSIONS.map((option) => (
            <label key={option.value} className="flex items-center gap-2">
              <input type="radio" name="sv-permission" className="size-4 accent-accent" checked={account.permission === option.value} onChange={() => set({ permission: option.value })} />
              {t(option.label)}
            </label>
          ))}
        </fieldset>
        <Field label={t("users.f.password")} error={errors.password ? t(errors.password) : undefined}>
          {(field) => <Input {...field} type="password" autoComplete="new-password" value={account.password} onChange={(event) => set({ password: event.target.value })} />}
        </Field>
        <Field label={t("users.f.repeat")} error={errors.repeat ? t(errors.repeat) : undefined}>
          {(field) => <Input {...field} type="password" autoComplete="new-password" value={account.repeat} onChange={(event) => set({ repeat: event.target.value })} />}
        </Field>
        <Field label={t("users.f.sshKey")} help={t("users.f.sshKeyHelp")} error={errors.sshKey ? t(errors.sshKey) : undefined}>
          {(field) => (
            <textarea
              {...field}
              rows={4}
              spellCheck={false}
              value={account.sshKey}
              onChange={(event) => set({ sshKey: event.target.value })}
              className="w-full min-w-0 rounded-md border border-rule-strong bg-paper px-3 py-2 font-mono text-sm break-all text-ink outline-2 -outline-offset-2 outline-transparent hover:bg-paper-2 focus-visible:outline-focus aria-invalid:border-error"
            />
          )}
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button onClick={onClose}>{t("op.cancel")}</Button>
          <Button type="submit" variant="primary">
            <ListChecks size={16} aria-hidden="true" />
            {t("op.review")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
