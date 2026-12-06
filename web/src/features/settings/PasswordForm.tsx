/**
 * Change of the password (spec 0033, FR-010): the current one, the new one
 * and its confirmation. On success the three fields are emptied and the
 * page says how many other sessions were ended; this session goes on.
 */
import { useRef, useState, type FormEvent } from "react";
import { Button } from "../../components/ui/button.tsx";
import { ApiError, api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { confirmationError, passwordError } from "../../lib/validate.ts";
import { PasswordInput } from "../auth/PasswordInput.tsx";

type FieldName = "current" | "next" | "confirmation";
const EMPTY = { current: "", next: "", confirmation: "" };

export function PasswordForm() {
  const { t } = useI18n();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [failure, setFailure] = useState("");
  const refs = { current: useRef<HTMLInputElement>(null), next: useRef<HTMLInputElement>(null), confirmation: useRef<HTMLInputElement>(null) };
  const set = (name: FieldName) => (value: string) => setValues((now) => ({ ...now, [name]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const found: Partial<Record<FieldName, string>> = {};
    if (!values.current) found.current = t("settings.wrongCurrent");
    const rule = passwordError(values.next);
    if (rule) found.next = t(rule);
    const match = confirmationError(values.next, values.confirmation);
    if (match) found.confirmation = t(match);
    setErrors(found);
    setDone("");
    setFailure("");
    const first = (Object.keys(refs) as FieldName[]).find((name) => found[name]);
    if (first) {
      refs[first].current?.focus();
      return;
    }
    setBusy(true);
    try {
      const { sessionsRevoked } = await api.changePassword({ currentPassword: values.current, newPassword: values.next });
      setValues(EMPTY);
      setDone(sessionsRevoked > 0 ? t("settings.changedOthers", { n: sessionsRevoked }) : t("settings.changed"));
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "invalid_current_password") {
        setErrors({ current: t("settings.wrongCurrent") });
        refs.current.current?.focus();
      } else if (caught instanceof ApiError && caught.status === 429) setFailure(t("login.throttled", { seconds: caught.retryAfter ?? 60 }));
      else if (!(caught instanceof ApiError && caught.status === 401)) setFailure(t("settings.saveError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex max-w-[26.25rem] flex-col gap-2">
      <PasswordInput label={t("settings.current")} name="current-password" value={values.current} onChange={set("current")} autoComplete="current-password" error={errors.current} inputRef={refs.current} />
      <PasswordInput label={t("settings.new")} name="new-password" value={values.next} onChange={set("next")} autoComplete="new-password" help={t("form.passwordHelp")} error={errors.next} inputRef={refs.next} />
      <PasswordInput label={t("form.confirmation")} name="confirm-password" value={values.confirmation} onChange={set("confirmation")} autoComplete="new-password" error={errors.confirmation} inputRef={refs.confirmation} />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="primary" busy={busy}>
          {busy ? t("form.sending") : t("settings.change")}
        </Button>
        {done ? (
          <p role="status" className="text-sm text-ok">
            {done}
          </p>
        ) : null}
        {failure ? (
          <p role="alert" className="text-sm text-error">
            {failure}
          </p>
        ) : null}
      </div>
    </form>
  );
}
