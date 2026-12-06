/**
 * Form of the first run (spec 0033, FR-002): the setup code shown in the
 * terminal, the user, the password with its confirmation and the two access
 * switches, both off. The rules are checked here before anything is sent;
 * the first invalid field takes the focus and its message.
 */
import { useRef, useState, type FormEvent } from "react";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { Switch } from "../../components/ui/switch.tsx";
import { ApiError, api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { confirmationError, passwordError, PASSWORD_MIN, setupCodeError, usernameError } from "../../lib/validate.ts";
import { PasswordInput } from "../auth/PasswordInput.tsx";

type FieldName = "setupCode" | "username" | "password" | "confirmation";

/** 0 to 3: too short, weak, fair, strong. Length first, then variety. */
export function passwordStrength(value: string): 0 | 1 | 2 | 3 {
  if (value.length < PASSWORD_MIN) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/].filter((kind) => kind.test(value)).length;
  if (value.length >= 20 || (value.length >= 16 && kinds >= 3)) return 3;
  return kinds >= 2 ? 2 : 1;
}

interface SetupFormProps {
  onCreated(): void;
  /** The account already exists: another tab finished first. */
  onTaken(): void;
}

export function SetupForm({ onCreated, onTaken }: SetupFormProps) {
  const { t } = useI18n();
  const [values, setValues] = useState({ setupCode: "", username: "", password: "", confirmation: "" });
  const [apiEnabled, setApiEnabled] = useState(false);
  const [dockerEnabled, setDockerEnabled] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const refs = { setupCode: useRef<HTMLInputElement>(null), username: useRef<HTMLInputElement>(null), password: useRef<HTMLInputElement>(null), confirmation: useRef<HTMLInputElement>(null) };
  const set = (name: FieldName) => (value: string) => setValues((current) => ({ ...current, [name]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const found: Partial<Record<FieldName, string>> = {};
    const check = (name: FieldName, key: string | undefined) => {
      if (key) found[name] = t(key);
    };
    check("setupCode", setupCodeError(values.setupCode));
    check("username", usernameError(values.username));
    check("password", passwordError(values.password));
    check("confirmation", confirmationError(values.password, values.confirmation));
    setErrors(found);
    setFailure("");
    const first = (Object.keys(refs) as FieldName[]).find((name) => found[name]);
    if (first) {
      refs[first].current?.focus();
      return;
    }
    setBusy(true);
    try {
      await api.setup({ setupCode: values.setupCode.trim().toUpperCase(), username: values.username, password: values.password, apiEnabled, dockerEnabled });
      setValues({ setupCode: "", username: "", password: "", confirmation: "" });
      onCreated();
    } catch (caught) {
      setBusy(false);
      if (caught instanceof ApiError && caught.status === 409) {
        setValues({ setupCode: "", username: "", password: "", confirmation: "" });
        onTaken();
      } else if (caught instanceof ApiError && caught.code === "invalid_setup_code") {
        setErrors({ setupCode: t("form.setupCodeWrong") });
        refs.setupCode.current?.focus();
      } else setFailure(t(caught instanceof ApiError && caught.status === 0 ? "app.unreachable" : "setup.failed"));
    }
  };

  const strength = passwordStrength(values.password);
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2">
      <Field label={t("form.setupCode")} help={t("form.setupCodeHelp")} error={errors.setupCode}>
        {(field) => <Input {...field} ref={refs.setupCode} name="setup-code" value={values.setupCode} onChange={(event) => set("setupCode")(event.target.value)} placeholder="K7Q2M-9XH4P" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-required="true" className="font-mono" />}
      </Field>
      <Field label={t("form.username")} help={t("form.usernameHelp")} error={errors.username}>
        {(field) => <Input {...field} ref={refs.username} name="username" value={values.username} onChange={(event) => set("username")(event.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} aria-required="true" />}
      </Field>
      <PasswordInput
        label={t("form.password")}
        name="new-password"
        value={values.password}
        onChange={set("password")}
        autoComplete="new-password"
        help={values.password ? `${t("form.strength")}: ${t(`form.strength.${strength}`)}` : t("form.passwordHelp")}
        error={errors.password}
        inputRef={refs.password}
      />
      <PasswordInput label={t("form.confirmation")} name="confirm-password" value={values.confirmation} onChange={set("confirmation")} autoComplete="new-password" error={errors.confirmation} inputRef={refs.confirmation} />
      <fieldset className="mb-4 flex flex-col gap-4 border-t border-rule pt-4">
        <legend className="sr-only">{t("setup.access")}</legend>
        <Switch label={t("setup.api")} help={t("setup.apiHelp")} checked={apiEnabled} onChange={(event) => setApiEnabled(event.target.checked)} />
        <Switch label={t("setup.docker")} help={t("setup.dockerHelp")} checked={dockerEnabled} onChange={(event) => setDockerEnabled(event.target.checked)} />
      </fieldset>
      {failure ? (
        <p role="alert" className="text-sm text-error">
          {failure}
        </p>
      ) : null}
      <Button type="submit" variant="primary" busy={busy}>
        {busy ? t("form.sending") : t("setup.submit")}
      </Button>
    </form>
  );
}
