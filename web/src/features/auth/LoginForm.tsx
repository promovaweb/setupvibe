/**
 * Sign-in form (spec 0033, FR-003). Any wrong credential gets the same
 * message, the password field is emptied and focused, and a 429 holds the
 * button until the time the service asked for. Nothing typed here is stored
 * or logged.
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { ApiError, api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { PasswordInput } from "./PasswordInput.tsx";

export function LoginForm({ onSignedIn }: { onSignedIn(): void }) {
  const { t } = useI18n();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"invalid" | "failed">();
  const [wait, setWait] = useState(0);
  const [asked, setAsked] = useState(0);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || wait > 0) return;
    setBusy(true);
    setError(undefined);
    try {
      await api.login({ username, password });
      setPassword("");
      onSignedIn();
    } catch (caught) {
      setPassword("");
      if (caught instanceof ApiError && caught.status === 429) {
        setAsked(caught.retryAfter ?? 60);
        setWait(caught.retryAfter ?? 60);
      } else setError(caught instanceof ApiError && (caught.status === 401 || caught.status === 400) ? "invalid" : "failed");
      setBusy(false);
      passwordRef.current?.focus();
    }
  };

  const message = wait > 0 ? t("login.throttled", { seconds: asked }) : error ? t(`login.${error}`) : "";
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2">
      <Field label={t("form.username")}>
        {(field) => <Input {...field} name="username" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} aria-required="true" />}
      </Field>
      <PasswordInput label={t("form.password")} name="password" value={password} onChange={setPassword} autoComplete="current-password" inputRef={passwordRef} />
      <p className="min-h-[1lh] text-sm text-error">{message ? <span role="alert">{message}</span> : null}</p>
      <Button type="submit" variant="primary" busy={busy} disabled={wait > 0}>
        {busy ? t("form.sending") : t("login.submit")}
      </Button>
    </form>
  );
}
