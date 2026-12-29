/**
 * Sign-in by PIN in the Terminal prompt model (spec 0112; contract of specs
 * 0033, 0039 and 0040).
 *
 * The sixth digit submits automatically and the button stays for whoever
 * prefers it. A wrong PIN shows in the terminal status line, clears the input
 * and restores focus. A 429 (`too_many_attempts`) and a 423 (`login_locked`)
 * disable the input and button with a live countdown bar; the lock hides the
 * footer through `onLockChange` so the `setupvibe service reset-pin` hint
 * appears only once. Nothing typed here is stored or logged.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { PinInput } from "../../components/auth/PinInput.tsx";
import { Button } from "../../components/ui/button.tsx";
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

export function LoginForm({
  onSignedIn,
  onLockChange,
  footerId,
}: {
  onSignedIn(): void;
  onLockChange?(locked: boolean): void;
  footerId?: string;
}) {
  const { t } = useI18n();
  const statusId = useId();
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

  const held = wait > 0;
  const locked = held && hold === "locked";

  useEffect(() => {
    onLockChange?.(locked);
  }, [locked, onLockChange]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  // The wait is over: the field comes back and takes focus.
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

  const alertMessage = held
    ? hold === "locked"
      ? t("login.locked", { time: span(asked) })
      : t("login.throttled", { seconds: asked })
    : error === "format"
      ? t("form.pinRule")
      : error
        ? t(`login.${error}`)
        : "";

  const tone = held ? "hold" : error ? "error" : done ? "ok" : "muted";
  const sigil = held ? "!" : error ? "✗" : busy ? "…" : done ? "✓" : "›";
  const describedBy = [statusId, footerId].filter(Boolean).join(" ") || undefined;

  return (
    <form onSubmit={submit} noValidate className="term-form">
      <PinInput
        label={t("form.pin")}
        name="pin"
        value={pin}
        onChange={(next) => {
          setPin(next);
          if (error) setError(undefined);
        }}
        onComplete={(value) => void send(value)}
        autoComplete="current-password"
        variant="login"
        describedBy={describedBy}
        disabled={held}
        reserve={false}
        clearOnEscape
        inputRef={pinRef}
        shake={refused}
      />

      <div id={statusId} data-term-status="" className="term-output" aria-live="polite">
        <div className="term-log-line" data-tone={tone}>
          <span className="term-log-sigil" aria-hidden="true">
            {sigil}
          </span>
          {alertMessage ? (
            <p role="alert" className="m-0">
              {alertMessage}
            </p>
          ) : (
            <span>{busy ? t("form.sending") : t("auth.autoSubmitHint")}</span>
          )}
        </div>

        {held ? (
          <div className="term-hold">
            <div aria-hidden="true" className="term-hold-meter">
              <span className="term-hold-track">
                <span className="hold-bar term-hold-fill" style={{ transform: `scaleX(${asked ? wait / asked : 0})` }} />
              </span>
              <span className="num term-hold-clock">{clock(wait)}</span>
            </div>
            {hold === "locked" ? <p className="term-locked-hint">{t("login.lockedHint")}</p> : null}
          </div>
        ) : null}
      </div>

      <div className="term-action-row">
        <Button type="submit" variant="primary" size="lg" busy={busy} success={done} disabled={held} className="term-submit">
          {busy ? t("form.sending") : t("login.submit")}
        </Button>

        <div className="term-keys-hint" aria-hidden="true">
          <span>
            <kbd className="term-kbd">Enter</kbd>
            {t("auth.keySubmit")}
          </span>
          <span>
            <kbd className="term-kbd">Esc</kbd>
            {t("auth.keyClear")}
          </span>
        </div>
      </div>
    </form>
  );
}
