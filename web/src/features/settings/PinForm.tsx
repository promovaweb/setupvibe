/**
 * Change of the PIN (spec 0039, FR-010; it replaced the password form of
 * spec 0033): the current PIN, the new one and its confirmation, each a
 * 6-digit field with the numeric keyboard. The form checks the format, the
 * weak rule and the confirmation before sending; the service checks again
 * and answers 403 `invalid_current_pin`, 400 `weak_pin`, 429 for the limit
 * of the address and 423 `login_locked` for the global lock. On success the
 * three fields are emptied and the page says how many other sessions ended;
 * this session goes on.
 */
import { useRef, useState, type FormEvent, type Ref } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { ApiError } from "../../lib/api.ts";
import { plural, useI18n } from "../../lib/i18n.tsx";
import { changePin } from "./pin-api.ts";
import { isWeakPin, PIN_PATTERN, pinText, type PinKey } from "./pin-messages.ts";

type FieldName = "current" | "next" | "confirmation";
const EMPTY = { current: "", next: "", confirmation: "" };

interface PinInputProps {
  label: string;
  name: string;
  value: string;
  onChange(value: string): void;
  autoComplete: "current-password" | "new-password";
  help?: string;
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
}

/** Masked 6-digit field: numeric keyboard, digits only, at most six. */
function PinInput({ label, name, value, onChange, autoComplete, help, error, inputRef }: PinInputProps) {
  return (
    <Field label={label} help={help} error={error}>
      {(field) => (
        <Input
          {...field}
          ref={inputRef}
          name={name}
          type="password"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
          autoComplete={autoComplete}
          aria-required="true"
          spellCheck={false}
          className="max-w-40 font-mono tracking-[0.4em]"
        />
      )}
    </Field>
  );
}

export function PinForm() {
  const { language } = useI18n();
  const p = (key: PinKey, values: Record<string, string | number> = {}) => plural(pinText(language, key, values), values);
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
    if (!PIN_PATTERN.test(values.current)) found.current = p("format");
    if (!PIN_PATTERN.test(values.next)) found.next = p("format");
    else if (isWeakPin(values.next)) found.next = p("weak");
    else if (values.next === values.current) found.next = p("same");
    if (!found.next && values.confirmation !== values.next) found.confirmation = p("mismatch");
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
      const { sessionsRevoked } = await changePin({ currentPin: values.current, newPin: values.next });
      setValues(EMPTY);
      setDone(sessionsRevoked > 0 ? p("changedOthers", { n: sessionsRevoked }) : p("changed"));
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "invalid_current_pin") {
        setErrors({ current: p("wrongCurrent") });
        refs.current.current?.focus();
      } else if (caught instanceof ApiError && caught.code === "weak_pin") {
        setErrors({ next: p("weak") });
        refs.next.current?.focus();
      } else if (caught instanceof ApiError && caught.status === 423) setFailure(p("locked", { minutes: Math.max(1, Math.ceil((caught.retryAfter ?? 900) / 60)) }));
      else if (caught instanceof ApiError && caught.status === 429) setFailure(p("throttled", { seconds: caught.retryAfter ?? 60 }));
      else if (!(caught instanceof ApiError && caught.status === 401)) setFailure(p("error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex max-w-[26.25rem] flex-col gap-2">
      <PinInput label={p("current")} name="current-pin" value={values.current} onChange={set("current")} autoComplete="current-password" error={errors.current} inputRef={refs.current} />
      <PinInput label={p("next")} name="new-pin" value={values.next} onChange={set("next")} autoComplete="new-password" help={p("help")} error={errors.next} inputRef={refs.next} />
      <PinInput label={p("confirmation")} name="confirm-pin" value={values.confirmation} onChange={set("confirmation")} autoComplete="new-password" error={errors.confirmation} inputRef={refs.confirmation} />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="primary" busy={busy}>
          <KeyRound size={16} aria-hidden="true" />
          {busy ? p("sending") : p("change")}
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
