/**
 * Form of the first run (spec 0033, FR-002; spec 0037, FR-005; contract of
 * spec 0039), in three visible steps: the setup code shown in the terminal,
 * the sign-in PIN with its confirmation, and the two access switches, both
 * off. The steps are one form with one button: nothing is sent before the
 * end. The rules are checked here before anything is sent (the service
 * checks again); the first invalid field takes the focus and its message,
 * right under it. A step whose fields are valid shows a check on its number.
 *
 * Compact since spec 0040 (FR-001, FR-003, FR-005): steps 16px apart, a
 * 20px number in ink (the accent stays on the button and the focus), the
 * step title as the visible name of the code field, 40px controls, and the
 * accesses as the compact rows of the ReUI composition `c-field-10`.
 */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Check, Container, Plug } from "lucide-react";
import { useAnimate } from "motion/react-mini";
import { settle } from "../auth/settle.ts";
import { PinInput } from "../../components/auth/PinInput.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { Code } from "../../components/ui/inline-code.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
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

/** The command of the help line ("setupvibe service status") is set in the mono face, on the same single line (finish review of spec 0041). */
function withCommand(text: string): ReactNode {
  // The same treatment as the commands of the inventory descriptions (Code of inline-code.tsx, spec 0043).
  return text.split(/(setupvibe service status)/).map((part, index) => (index % 2 ? <Code key={index}>{part}</Code> : part));
}

export function SetupForm({ onCreated, onTaken }: SetupFormProps) {
  const { t } = useI18n();
  const [values, setValues] = useState(EMPTY);
  const [apiEnabled, setApiEnabled] = useState(false);
  const [dockerEnabled, setDockerEnabled] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const refs = { setupCode: useRef<HTMLInputElement>(null), pin: useRef<HTMLInputElement>(null), confirmation: useRef<HTMLInputElement>(null) };
  // A field that changes drops its own message: the error stays only while it is true.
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
      // The button shows its check for a moment before the screen moves on (spec 0041, FR-004).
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
      } else setFailure(t(caught instanceof ApiError && caught.status === 0 ? "app.unreachable" : "setup.failed"));
    }
  };

  const codeDone = !setupCodeError(values.setupCode);
  const pinDone = !newPinError(values.pin) && values.pin === values.confirmation;
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <ol data-step-rail="" data-progress={Number(codeDone) + Number(pinDone)} className="flex flex-col gap-4 [@media(max-height:44rem)]:gap-3">
        <Step n={1} title={t("setup.step1")} done={codeDone} rail>
          <Field label={t("form.setupCode")} help={withCommand(t("form.setupCodeHelp"))} error={errors.setupCode} hideLabel>
            {(field) => <Input {...field} ref={refs.setupCode} name="setup-code" value={values.setupCode} onChange={(event) => set("setupCode")(event.target.value)} placeholder="K7Q2M-9XH4P" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-required="true" className="h-10 font-mono uppercase placeholder:normal-case" />}
          </Field>
        </Step>
        <Step n={2} title={t("setup.step2")} done={pinDone} rail>
          <PinInput label={t("form.pin")} name="new-pin" value={values.pin} onChange={set("pin")} onComplete={() => refs.confirmation.current?.focus()} autoComplete="new-password" help={t("form.pinHelp")} error={errors.pin} inputRef={refs.pin} />
          <PinInput label={t("form.pinConfirmation")} name="confirm-pin" value={values.confirmation} onChange={set("confirmation")} autoComplete="new-password" error={errors.confirmation} reserve={false} inputRef={refs.confirmation} />
        </Step>
        <Step n={3} title={t("setup.step3")} last>
          <div className="flex flex-col gap-3">
            <SwitchRow icon={Plug} label={t("setup.api")} help={t("setup.apiHelp")} checked={apiEnabled} onCheckedChange={setApiEnabled} />
            <SwitchRow icon={Container} label={t("setup.docker")} help={t("setup.dockerHelp")} checked={dockerEnabled} onCheckedChange={setDockerEnabled} />
          </div>
        </Step>
      </ol>
      {failure ? (
        <p role="alert" className="text-sm text-error">
          {failure}
        </p>
      ) : null}
      <Button type="submit" variant="primary" size="lg" busy={busy} success={done}>
        {busy ? t("form.sending") : t("setup.submit")}
      </Button>
    </form>
  );
}

/** One step: a quiet 20px number beside its title, and its fields in a fieldset named by the title. */
function Step({ n, title, done, rail, children }: { n: number; title: string; done?: boolean; last?: boolean; rail?: boolean; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <li className="relative grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2.5">
      {rail ? <RailSegment done={Boolean(done)} /> : null}
      <span aria-hidden="true" data-step={n} data-done={done ? "" : undefined} className={cn("num flex size-5 items-center justify-center rounded-sm border text-xs font-bold transition-colors duration-(--dur-micro)", done ? "border-ink text-ink" : "border-muted text-ink-2")}>
        {done ? <Check size={12} strokeWidth={3} /> : n}
      </span>
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 font-display text-base leading-5 font-bold">
          <span className="sr-only">{t("setup.stepOf", { n })}: </span>
          {title}
        </legend>
        {children}
      </fieldset>
    </li>
  );
}


/**
 * Segment of the step rail (spec 0041, FR-004): a thin line from the number
 * of a step down to the next one, which fills with ink, like the check of
 * the step, once it is valid. The fill is a scale on the vertical axis played by
 * `motion/react-mini` (Web Animations, no style element), set at once
 * under reduced motion or without Web Animations.
 */
function RailSegment({ done }: { done: boolean }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  useEffect(() => {
    const fill = scope.current?.querySelector<HTMLElement>("[data-rail-fill]");
    if (!fill) return;
    const target = done ? "scaleY(1)" : "scaleY(0)";
    // Without Web Animations (old engines, tests) or under reduced motion the fill takes its place at once.
    if (typeof fill.animate !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      fill.style.transform = target;
      return;
    }
    // A newer state cancels the running fill; the canceled animation is not an error.
    animate("[data-rail-fill]", { transform: target }, { duration: 0.36, ease: [0.22, 1, 0.36, 1] }).finished.catch(() => undefined);
  }, [done, animate, scope]);
  return (
    <span ref={scope} aria-hidden="true" data-rail-segment="" className="pointer-events-none absolute top-6 -bottom-3 left-2.5 w-px -translate-x-1/2 bg-muted">
      <span data-rail-fill="" className="block size-full origin-top scale-y-0 bg-ink" />
    </span>
  );
}
