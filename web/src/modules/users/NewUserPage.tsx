/**
 * Dedicated full-page New User screen (`/users/new`, spec 0060, FR-005 and FR-006):
 * two columns on desktop (form on the left, real FAQ on the right) and stacked on
 * phones (FAQ below the form). Invalid data stays in the browser with focus moving
 * to the first invalid field. On confirmed success, navigates to `/users/<login>`.
 */
import { ArrowLeft, ListChecks, UserPlus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { oneTimeSecret } from "../../lib/operations.ts";
import { validateAccount, type NewAccount, type Permission } from "./model.ts";
import { UserCreateFaq } from "./UserCreateFaq.tsx";

const PERMISSIONS: ReadonlyArray<{ value: Permission; label: string; help: string }> = [
  { value: "none", label: "accounts.none", help: "users.f.permNoneHelp" },
  { value: "sudo", label: "accounts.sudo", help: "users.f.permSudoHelp" },
  { value: "nopasswd", label: "accounts.nopasswd", help: "users.f.permNopasswdHelp" },
];

export function NewUserPage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const existing = useResource(api.users, []);
  const [account, setAccount] = useState<NewAccount>({ name: "", permission: "none", password: "", repeat: "", sshKey: "" });
  const [errors, setErrors] = useState<ReturnType<typeof validateAccount>>({});
  const [ask, setAsk] = useState<OperationAsk>();
  const [createdName, setCreatedName] = useState<string>();

  const nameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const repeatRef = useRef<HTMLInputElement>(null);
  const sshKeyRef = useRef<HTMLTextAreaElement>(null);

  const set = (change: Partial<NewAccount>) => {
    setAccount((current) => ({ ...current, ...change }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(change) as Array<keyof typeof next>) delete next[key];
      return next;
    });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = account.name.trim();
    const found = validateAccount({ ...account, name: trimmedName });
    if (!found.name && existing.data?.accounts.some((item) => item.name === trimmedName)) {
      found.name = "users.e.duplicate";
    }
    setErrors(found);
    if (Object.keys(found).length) {
      if (found.name) nameRef.current?.focus();
      else if (found.password) passwordRef.current?.focus();
      else if (found.repeat) repeatRef.current?.focus();
      else if (found.sshKey) sshKeyRef.current?.focus();
      return;
    }
    const key = account.sshKey.trim();
    const secret = oneTimeSecret(account.password);
    // Clear password fields from the DOM immediately once handed to the one-time secret.
    setAccount((current) => ({ ...current, password: "", repeat: "" }));
    setCreatedName(trimmedName);
    setAsk({
      title: t("users.op.create", { name: trimmedName }),
      done: t("accounts.created", { name: trimmedName }),
      request: {
        command: ["user", "create"],
        args: [trimmedName],
        options: {
          ...(account.permission === "sudo" ? { sudo: true as const } : {}),
          ...(account.permission === "nopasswd" ? { nopasswd: true as const } : {}),
          ...(key ? { "ssh-key": key } : {}),
        },
        secret,
      },
    });
  };

  return (
    <>
      <PageHeader
        title={t("accounts.new")}
        description={t("users.createLead")}
        actions={
          <Button asChild>
            <Link href="/users">
              <ArrowLeft size={16} aria-hidden="true" />
              {t("users.back")}
            </Link>
          </Button>
        }
      />

      <div data-layout="fluid" data-users-new="" className="grid gap-gutter xl:grid-cols-12">
        <div style={enter(1)} className="enter-rise min-w-0 xl:col-span-7">
          <Panel aria-labelledby="sv-user-create-form" className="h-full">
            <PanelHeader id="sv-user-create-form" title={t("users.createFormTitle")} icon={UserPlus} />
            <form noValidate onSubmit={submit} className="flex flex-col gap-4 p-4">
              <Field label={t("users.f.name")} help={t("users.f.nameHelp")} error={errors.name ? t(errors.name) : undefined}>
                {(field) => (
                  <Input
                    {...field}
                    ref={nameRef}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={account.name}
                    onChange={(event) => set({ name: event.target.value })}
                  />
                )}
              </Field>

              <fieldset className="flex flex-col gap-2">
                <legend className="pb-1 text-sm font-medium text-ink">{t("users.f.permission")}</legend>
                <div className="grid gap-2">
                  {PERMISSIONS.map((option) => {
                    const active = account.permission === option.value;
                    return (
                      <label
                        key={option.value}
                        data-perm-option={option.value}
                        className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 ${
                          active ? "border-accent bg-accent-soft" : "border-rule bg-paper hover:border-rule-strong"
                        }`}
                      >
                        <input
                          type="radio"
                          name="sv-permission"
                          className="mt-0.5 size-4 shrink-0 accent-accent"
                          checked={active}
                          onChange={() => set({ permission: option.value })}
                        />
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="text-sm font-medium text-ink">{t(option.label)}</span>
                          <span className="text-xs text-ink-2">{t(option.help)}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("users.f.password")} error={errors.password ? t(errors.password) : undefined}>
                  {(field) => (
                    <Input
                      {...field}
                      ref={passwordRef}
                      type="password"
                      autoComplete="new-password"
                      value={account.password}
                      onChange={(event) => set({ password: event.target.value })}
                    />
                  )}
                </Field>
                <Field label={t("users.f.repeat")} error={errors.repeat ? t(errors.repeat) : undefined}>
                  {(field) => (
                    <Input
                      {...field}
                      ref={repeatRef}
                      type="password"
                      autoComplete="new-password"
                      value={account.repeat}
                      onChange={(event) => set({ repeat: event.target.value })}
                    />
                  )}
                </Field>
              </div>

              <Field label={t("users.f.sshKey")} help={t("users.f.sshKeyHelp")} error={errors.sshKey ? t(errors.sshKey) : undefined}>
                {(field) => (
                  <textarea
                    {...field}
                    ref={sshKeyRef}
                    rows={4}
                    spellCheck={false}
                    value={account.sshKey}
                    onChange={(event) => set({ sshKey: event.target.value })}
                    className="w-full min-w-0 rounded-md border border-rule-strong bg-paper px-3 py-2 font-mono text-sm break-all text-ink outline-2 -outline-offset-2 outline-transparent hover:bg-paper-2 focus-visible:outline-focus aria-invalid:border-error"
                  />
                )}
              </Field>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-rule pt-4">
                <Button asChild>
                  <Link href="/users">{t("op.cancel")}</Link>
                </Button>
                <Button type="submit" variant="primary">
                  <ListChecks size={16} aria-hidden="true" />
                  {t("op.review")}
                </Button>
              </div>
            </form>
          </Panel>
        </div>

        <div style={enter(2)} className="enter-rise min-w-0 xl:col-span-5">
          <UserCreateFaq />
        </div>
      </div>

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed && createdName) navigate(`/users/${encodeURIComponent(createdName)}`);
          }}
        />
      ) : null}
    </>
  );
}
