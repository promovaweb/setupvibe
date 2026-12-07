/**
 * Sign-in by PIN (spec 0033, FR-003; spec 0037, FR-004; contract of spec
 * 0039). The sixth digit sends the form by itself, and the button stays for
 * whoever prefers it. A wrong PIN gets one message, the field is emptied and
 * focused. A 429 of this address (`too_many_attempts`) and the 423 lock of
 * the whole entry (`login_locked`) hold the field and the button until the
 * time the service asked for, with the time left counting down; the lock
 * also says how to open it on the machine. Nothing typed here is stored or
 * logged. Compact since spec 0040: a 40px button that shows a spinner while
 * the PIN is sent, and the messages right under the field.
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../../components/ui/button.tsx";
import { PinInput } from "../../components/auth/PinInput.tsx";
import { ApiError, api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { pinError } from "../../lib/validate.ts";
import { settle } from "./settle.ts";

type Hold = "throttled" | "locked";

/** `m:ss` of a number of seconds. */
export function clock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

/** The asked wait in words: seconds below a minute, whole minutes from there. */
function span(seconds: number): string {
  return seconds < 60 ? `${seconds} s` : `${Math.ceil(seconds / 60)} min`;
}

export function LoginForm({ onSignedIn }: { onSignedIn(): void }) {
  const { t } = useI18n();
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"invalid" | "failed" | "format">();
  const [hold, setHold] = useState<Hold>();
  const [wait, setWait] = useState(0);
  const [asked, setAsked] = useState(0);
  const [refused, setRefused] = useState(0);
  const [done, setDone] = useState(false);
  const pinRef = useRef<HTMLInputElement>(null);
  const sending = useRef(false);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  // The wait is over: the field comes back and takes the focus.
  useEffect(() => {
    if (hold && wait <= 0) {
      setHold(undefined);
      requestAnimationFrame(() => pinRef.current?.focus());
    }
  }, [hold, wait]);

  const send = async (value: string) => {
    if (sending.current || wait > 0) return;
    if (pinError(value)) {
      setError("format");
      pinRef.current?.focus();
      return;
    }
    sending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await api.login({ pin: value });
      setPin("");
      // The button shows its check for a moment before the screen moves on (spec 0041, FR-004).
      setBusy(false);
      setDone(true);
      await settle();
      onSignedIn();
    } catch (caught) {
      setPin("");
      if (caught instanceof ApiError && (caught.status === 429 || caught.code === "login_locked")) {
        // `Retry-After` comes with both answers; without it, the windows of spec 0039.
        const seconds = caught.retryAfter || (caught.code === "login_locked" ? 900 : 60);
        setHold(caught.code === "login_locked" ? "locked" : "throttled");
        setAsked(seconds);
        setWait(seconds);
      } else {
        const wrong = caught instanceof ApiError && (caught.status === 401 || caught.status === 400);
        setError(wrong ? "invalid" : "failed");
        // A refused PIN shakes the boxes once (spec 0041, FR-004).
        if (wrong) setRefused((count) => count + 1);
        requestAnimationFrame(() => pinRef.current?.focus());
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send(pin);
  };

  const held = wait > 0;
  const message = held
    ? hold === "locked"
      ? t("login.locked", { time: span(asked) })
      : t("login.throttled", { seconds: asked })
    : error === "format"
      ? t("form.pinRule")
      : error
        ? t(`login.${error}`)
        : "";

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <PinInput label={t("form.pin")} name="pin" value={pin} onChange={setPin} onComplete={(value) => void send(value)} autoComplete="current-password" disabled={held} reserve={false} inputRef={pinRef} shake={refused} />
      {message ? (
        <div className="-mt-1 flex flex-col gap-2 text-sm">
          <p role="alert" className={held ? "text-ink" : "text-error"}>
            {message}
          </p>
          {held ? (
            <>
              <div aria-hidden="true" className="flex items-center gap-3">
                <span className="h-1 flex-1 overflow-hidden rounded-sm bg-paper-3">
                  <span className="hold-bar block h-full origin-left bg-ink-2" style={{ transform: `scaleX(${asked ? wait / asked : 0})` }} />
                </span>
                <span className="num w-12 text-right text-ink-2">{clock(wait)}</span>
              </div>
              {hold === "locked" ? <p className="text-ink-2">{t("login.lockedHint")}</p> : null}
            </>
          ) : null}
        </div>
      ) : null}
      <Button type="submit" variant="primary" size="lg" busy={busy} success={done} disabled={held} className="mt-1">
        {busy ? t("form.sending") : t("login.submit")}
      </Button>
      {/* On phones the brand panel is a band without the terminal: the way back from a forgotten PIN stays in view here. */}
      {hold === "locked" ? null : (
        <p className="text-sm text-ink-2 lg:hidden">
          {t("auth.terminalLogin")} <code className="font-mono text-ink">setupvibe service reset-pin</code>
        </p>
      )}
    </form>
  );
}
