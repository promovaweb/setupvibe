/**
 * Form of the first run (spec 0033, FR-002; spec 0037, FR-005; contract of
 * spec 0039), in three visible steps: the setup code shown in the terminal,
 * the sign-in PIN with its confirmation, and the two access switches, both
 * off. The steps are one form with one button: nothing is sent before the
 * end. The rules are checked here before anything is sent (the service
 * checks again); the first invalid field takes the focus and its message. A
 * step whose fields are valid shows a check on its number.
 */
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Check } from "lucide-react";
import { PinInput } from "../../components/auth/PinInput.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { Switch } from "../../components/ui/switch.tsx";
import { ApiError, api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { newPinError, pinConfirmationError, setupCodeError } from "../../lib/validate.ts";

type FieldName = "setupCode" | "pin" | "confirmation";

interface SetupFormProps {
  onCreated(): void;
  /** The account already exists: another tab finished first. */
  onTaken(): void;
}

const EMPTY = { setupCode: "", pin: "", confirmation: "" };

export function SetupForm({ onCreated, onTaken }: SetupFormProps) {
  const { t } = useI18n();
  const [values, setValues] = useState(EMPTY);
  const [apiEnabled, setApiEnabled] = useState(false);
  const [dockerEnabled, setDockerEnabled] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const refs = { setupCode: useRef<HTMLInputElement>(null), pin: useRef<HTMLInputElement>(null), confirmation: useRef<HTMLInputElement>(null) };
  const set = (name: FieldName) => (value: string) => setValues((current) => ({ ...current, [name]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const found: Partial<Record<FieldName, string>> = {};
    const check = (name: FieldName, key: string | undefined) => {
      if (key) found[name] = t(key);
    };
    check("setupCode", setupCodeError(values.setupCode));
    check("pin", newPinError(values.pin));
    if (!found.pin) check("confirmation", pinConfirmationError(values.pin, values.confirmation));
    setErrors(found);
    setFailure("");
    const first = (Object.keys(refs) as FieldName[]).find((name) => found[name]);
    if (first) {
      refs[first].current?.focus();
      return;
    }
    setBusy(true);
    try {
      await api.setup({ setupCode: values.setupCode.trim().toUpperCase(), pin: values.pin, apiEnabled, dockerEnabled });
      setValues(EMPTY);
      onCreated();
    } catch (caught) {
      setBusy(false);
      if (caught instanceof ApiError && caught.status === 409) {
        setValues(EMPTY);
        onTaken();
      } else if (caught instanceof ApiError && caught.code === "invalid_setup_code") {
        setErrors({ setupCode: t("form.setupCodeWrong") });
        refs.setupCode.current?.focus();
      } else if (caught instanceof ApiError && (caught.code === "weak_pin" || caught.code === "invalid_pin")) {
        setValues((current) => ({ ...current, pin: "", confirmation: "" }));
        setErrors({ pin: t(caught.code === "weak_pin" ? "form.pinWeak" : "form.pinRule") });
        refs.pin.current?.focus();
      } else setFailure(t(caught instanceof ApiError && caught.status === 0 ? "app.unreachable" : "setup.failed"));
    }
  };

  const codeDone = !setupCodeError(values.setupCode);
  const pinDone = !newPinError(values.pin) && values.pin === values.confirmation;
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <ol className="flex flex-col">
        <Step n={1} title={t("setup.step1")} done={codeDone}>
          <Field label={t("form.setupCode")} help={t("form.setupCodeHelp")} error={errors.setupCode}>
            {(field) => <Input {...field} ref={refs.setupCode} name="setup-code" value={values.setupCode} onChange={(event) => set("setupCode")(event.target.value)} placeholder="K7Q2M-9XH4P" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-required="true" className="font-mono uppercase placeholder:normal-case" />}
          </Field>
        </Step>
        <Step n={2} title={t("setup.step2")} done={pinDone}>
          <PinInput label={t("form.pin")} name="new-pin" value={values.pin} onChange={set("pin")} onComplete={() => refs.confirmation.current?.focus()} autoComplete="new-password" help={t("form.pinHelp")} error={errors.pin} inputRef={refs.pin} />
          <PinInput label={t("form.pinConfirmation")} name="confirm-pin" value={values.confirmation} onChange={set("confirmation")} autoComplete="new-password" error={errors.confirmation} inputRef={refs.confirmation} />
        </Step>
        <Step n={3} title={t("setup.step3")} last>
          <div className="flex flex-col gap-4 pt-1">
            <Switch label={t("setup.api")} help={t("setup.apiHelp")} checked={apiEnabled} onChange={(event) => setApiEnabled(event.target.checked)} />
            <Switch label={t("setup.docker")} help={t("setup.dockerHelp")} checked={dockerEnabled} onChange={(event) => setDockerEnabled(event.target.checked)} />
          </div>
        </Step>
      </ol>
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

/** One step: its number on a line that joins the steps, and its fields in a fieldset named by the title. */
function Step({ n, title, done, last, children }: { n: number; title: string; done?: boolean; last?: boolean; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4">
      <div aria-hidden="true" className="flex flex-col items-center">
        <span data-step={n} data-done={done ? "" : undefined} className={cn("num flex size-8 items-center justify-center rounded-sm border text-sm font-bold transition-colors duration-(--dur-micro)", done ? "border-accent bg-accent text-accent-ink" : "border-ink-2 text-ink")}>
          {done ? <Check size={16} strokeWidth={3} /> : n}
        </span>
        {last ? null : <span className="w-px flex-1 bg-rule" />}
      </div>
      <fieldset className={cn("flex min-w-0 flex-col gap-2", last ? "pb-2" : "pb-6")}>
        <legend className="flex min-h-8 items-center font-display text-lg font-bold">
          <span className="sr-only">{t("setup.stepOf", { n })}: </span>
          {title}
        </legend>
        {children}
      </fieldset>
    </li>
  );
}
