/**
 * First-run form in the Terminal model (spec 0112; contract of specs 0033,
 * 0039 and 0040), in three visible steps inside one form with one button:
 * 1. Setup code shown on the terminal of the machine (`setupvibe service status`)
 * 2. 6-digit sign-in PIN and confirmation
 * 3. API and Docker permissions, both off by default
 *
 * Validation runs before submission and again on the service. The first
 * invalid field receives focus and its message right under the field. Valid
 * steps show a check mark, the word "Pronto"/"Ready", and fill the CSS step
 * rail (zero external animation library, still under reduced motion).
 */
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Check, Container, Plug } from "lucide-react";
import { PinInput } from "../../components/auth/PinInput.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Code } from "../../components/ui/inline-code.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { ApiError, api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { newPinError, pinConfirmationError, setupCodeError } from "../../lib/validate.ts";
import { settle } from "../auth/settle.ts";

type FieldName = "setupCode" | "pin" | "confirmation";

interface SetupFormProps {
  onCreated(): void;
  /** The account already exists: another tab finished first. */
  onTaken(): void;
  /** Footer command help element ID for aria-describedby on the setup code field. */
  footerId?: string;
}

const EMPTY = { setupCode: "", pin: "", confirmation: "" };

/** Sets `setupvibe service status` in the mono face inline. */
function withCommand(text: string): ReactNode {
  return text.split(/(setupvibe service status)/).map((part, index) => (index % 2 ? <Code key={index}>{part}</Code> : part));
}

export function SetupForm({ onCreated, onTaken, footerId }: SetupFormProps) {
  const { t } = useI18n();
  const codeId = useId();
  const codeHelpId = `${codeId}-help`;
  const codeErrorId = `${codeId}-error`;
  const [values, setValues] = useState(EMPTY);
  const [apiEnabled, setApiEnabled] = useState(false);
  const [dockerEnabled, setDockerEnabled] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const refs = {
    setupCode: useRef<HTMLInputElement>(null),
    pin: useRef<HTMLInputElement>(null),
    confirmation: useRef<HTMLInputElement>(null),
  };

  // A field that changes drops its own message: the error stays only while true.
  const set = (name: FieldName) => (value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
  };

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
      setBusy(false);
      setDone(true);
      await settle();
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
      } else {
        setFailure(t(caught instanceof ApiError && caught.status === 0 ? "app.unreachable" : "setup.failed"));
      }
    }
  };

  const codeDone = !setupCodeError(values.setupCode) && !errors.setupCode;
  const pinDone = !newPinError(values.pin) && values.pin === values.confirmation && !errors.pin && !errors.confirmation;
  const codeDescribed = [footerId, errors.setupCode ? codeErrorId : codeHelpId].filter(Boolean).join(" ");

  return (
    <form onSubmit={submit} noValidate className="reg-form">
      <ol data-step-rail="" data-progress={Number(codeDone) + Number(pinDone)} className="reg-steps">
        <Step n={1} title={t("setup.step1")} done={codeDone} hasError={Boolean(errors.setupCode)} rail>
          <div data-slot="field" className="reg-pin-group">
            <div
              data-invalid={errors.setupCode ? "true" : undefined}
              data-disabled={busy ? "true" : undefined}
              className="reg-prompt-row"
              onClick={() => {
                if (!busy) refs.setupCode.current?.focus();
              }}
            >
              <span className="reg-prompt-label">
                <span className="term-chevron" aria-hidden="true">
                  ❯
                </span>
                <label htmlFor={codeId}>{t("form.setupCode")}</label>
              </span>
              <div className="reg-code-input-wrap">
                <input
                  id={codeId}
                  ref={refs.setupCode}
                  name="setup-code"
                  type="text"
                  value={values.setupCode}
                  onChange={(event) => set("setupCode")(event.target.value.toUpperCase())}
                  placeholder="K7Q2M-9XH4P"
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-required="true"
                  aria-invalid={errors.setupCode ? true : undefined}
                  aria-describedby={codeDescribed}
                  className="reg-code-input"
                />
                {codeDone ? (
                  <span className="reg-field-mark" aria-hidden="true">
                    <Check size={14} strokeWidth={2.5} />
                  </span>
                ) : null}
              </div>
            </div>

            <p className="reg-field-msg" data-tone={errors.setupCode ? "error" : "muted"}>
              {errors.setupCode ? (
                <span id={codeErrorId} data-slot="field-error">
                  {errors.setupCode}
                </span>
              ) : (
                <span id={codeHelpId} data-slot="field-help">
                  {withCommand(t("form.setupCodeHelp"))}
                </span>
              )}
            </p>
          </div>
        </Step>

        <Step n={2} title={t("setup.step2")} done={pinDone} hasError={Boolean(errors.pin || errors.confirmation)} rail>
          <div className="reg-pin-stack">
            <PinInput
              label={t("form.pin")}
              name="new-pin"
              value={values.pin}
              onChange={set("pin")}
              onComplete={() => refs.confirmation.current?.focus()}
              autoComplete="new-password"
              variant="setup"
              help={t("form.pinHelp")}
              error={errors.pin}
              inputRef={refs.pin}
            />
            <PinInput
              label={t("form.pinConfirmation")}
              name="confirm-pin"
              value={values.confirmation}
              onChange={set("confirmation")}
              autoComplete="new-password"
              variant="setup"
              error={errors.confirmation}
              reserve={false}
              inputRef={refs.confirmation}
            />
          </div>
        </Step>

        <Step n={3} title={t("setup.step3")} done={done} last>
          <div className="reg-perms-grid">
            <SwitchRow
              icon={Plug}
              label={t("setup.api")}
              help={t("setup.apiHelp")}
              stateText={t(apiEnabled ? "auth.stateOn" : "auth.stateOff")}
              checked={apiEnabled}
              onCheckedChange={setApiEnabled}
              className="reg-switch-row"
            />
            <SwitchRow
              icon={Container}
              label={t("setup.docker")}
              help={t("setup.dockerHelp")}
              stateText={t(dockerEnabled ? "auth.stateOn" : "auth.stateOff")}
              checked={dockerEnabled}
              onCheckedChange={setDockerEnabled}
              className="reg-switch-row"
            />
          </div>
        </Step>
      </ol>

      {failure ? (
        <p role="alert" className="reg-form-failure">
          {failure}
        </p>
      ) : null}

      <div className="term-action-row">
        <Button type="submit" variant="primary" size="lg" busy={busy} success={done} className="term-submit">
          {busy ? t("form.sending") : t("setup.submit")}
        </Button>

        <div className="term-keys-hint" aria-hidden="true">
          <span>
            <kbd className="term-kbd">Enter</kbd>
            {t("auth.keyCreate")}
          </span>
          <span>
            <kbd className="term-kbd">Tab</kbd>
            {t("auth.keyNext")}
          </span>
        </div>
      </div>
    </form>
  );
}

/** One step of the three-step Terminal registration session. */
function Step({
  n,
  title,
  done,
  hasError,
  rail,
  last,
  children,
}: {
  n: number;
  title: string;
  done?: boolean;
  hasError?: boolean;
  rail?: boolean;
  last?: boolean;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <li className={cn("reg-step", last && "reg-step-last")} data-done={done ? "true" : undefined} data-error={hasError ? "true" : undefined}>
      {rail ? (
        <span aria-hidden="true" data-rail-segment="" className="reg-rail">
          <span data-rail-fill="" className="reg-rail-fill" />
        </span>
      ) : null}
      <span aria-hidden="true" data-step={n} data-done={done ? "" : undefined} className="num reg-badge">
        {done ? <Check size={12} strokeWidth={3} /> : n}
      </span>
      <fieldset className="reg-fieldset">
        <legend className="reg-legend">
          <span>
            <span className="sr-only">{t("setup.stepOf", { n })}: </span>
            {title}
          </span>
          {done && n < 3 ? (
            <span data-step-done={n} className="reg-done-word">
              {t("auth.stepDone")}
            </span>
          ) : null}
        </legend>
        {children}
      </fieldset>
    </li>
  );
}
