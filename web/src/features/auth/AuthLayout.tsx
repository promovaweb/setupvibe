/**
 * Shared Terminal frame for the two screens outside the shell, `/login` and
 * `/setup` (spec 0112).
 *
 * Behind everything, the photograph drawn for this page load (servers or
 * terminals) under one black veil at 75%, for the eye only: the page is black
 * until it arrives, or if it fails. Its credit is plain text in the bottom
 * corner, or after the frame on narrow windows. Three bands inside a single
 * centred, opaque frame (`39rem` max width):
 * 1. Header (`data-auth-head`): `#!` mark (dark/light SVG) + `SetupVibe` + a
 *    short screen label (`login` or `primeira execução`, never a fake CLI
 *    command).
 * 2. Body (`data-auth-body`): optional insecure HTTP warning (`app.insecure`),
 *    optional top notice (expired session or account created in another tab),
 *    heading/lead, and the screen's form.
 * 3. Footer (`data-auth-foot`): the real terminal help command (`setupvibe
 *    service reset-pin` on login, `setupvibe service status` on setup) with a
 *    copy button that honestly falls back to text selection when clipboard
 *    access is unavailable over plain HTTP. Hidden on login when locked (423)
 *    so the unlock command appears once.
 *
 * Before sign-in the layout renders only static brand/help copy and never
 * displays machine data (hostname, address, edition, version or OS).
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import markDark from "../../../../brand/logo/icon-dark.svg";
import markLight from "../../../../brand/logo/icon-light.svg";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { insecureOrigin } from "../../lib/validate.ts";
import { pagePhoto } from "./photos/index.ts";

export type AuthVariant = "login" | "setup";

const HELP_COMMANDS: Record<AuthVariant, string> = {
  login: "setupvibe service reset-pin",
  setup: "setupvibe service status",
};

interface AuthLayoutProps {
  title: string;
  lead: string;
  variant: AuthVariant;
  /** Optional status banner shown above the intro/prompt (e.g. expired session). */
  banner?: ReactNode;
  /** Hide the footer help strip (used when login is locked by 423 so reset-pin appears once). */
  hideFooter?: boolean;
  /** Optional id for the footer help strip so fields can reference it in aria-describedby. */
  footerId?: string;
  children: ReactNode;
}

export function AuthLayout({ title, lead, variant, banner, hideFooter = false, footerId, children }: AuthLayoutProps) {
  const { t } = useI18n();
  const [photoFailed, setPhotoFailed] = useState(false);
  const insecure = insecureOrigin(location.protocol, location.hostname);
  const command = HELP_COMMANDS[variant];
  const isSetup = variant === "setup";

  return (
    <div data-auth-screen="" data-motion-root="" className={cn("term-screen", isSetup && "term-screen-reg")}>
      <div data-auth-backdrop="" aria-hidden="true" className="term-backdrop">
        {photoFailed ? null : (
          <img src={pagePhoto.src} alt="" decoding="async" fetchPriority="low" onError={() => setPhotoFailed(true)} style={{ objectPosition: pagePhoto.position }} />
        )}
      </div>

      <main data-auth-frame="" style={{ "--enter": 0 } as CSSProperties} className="term-frame enter-rise">
        <header data-auth-head="" className="term-head">
          <div className="term-brand">
            <img src={markDark} alt="" width={28} height={28} className="auth-mark-dark" />
            <img src={markLight} alt="" width={28} height={28} className="auth-mark-light" />
            <span className="term-title">{t("app.name")}</span>
          </div>
          <span data-auth-tag="" className="term-cmd-tag">
            {t(isSetup ? "auth.tagSetup" : "auth.tagLogin")}
          </span>
        </header>

        <div data-auth-body="" className={cn("term-body", isSetup && "term-body-reg")}>
          {insecure ? (
            <Alert role="note" variant="warning" className="term-alert-warn">
              <ShieldAlert aria-hidden="true" />
              <AlertDescription>{t("app.insecure")}</AlertDescription>
            </Alert>
          ) : null}

          {banner}

          {isSetup ? (
            <div className="reg-intro-row">
              <h1 className="reg-heading">{title}</h1>
              <p data-auth-lead="" className="term-intro">
                {lead}
              </p>
            </div>
          ) : (
            <>
              <h1 className="sr-only">{title}</h1>
              <p data-auth-lead="" className="term-intro">
                {lead}
              </p>
            </>
          )}

          {children}
        </div>

        {hideFooter ? null : <AuthFooter id={footerId} variant={variant} command={command} />}
      </main>

      {photoFailed ? null : (
        <p data-photo-credit="" className="term-credit">
          {t("auth.photoCredit", { author: pagePhoto.author })}
        </p>
      )}
    </div>
  );
}

/** Footer strip with the terminal help command and an honest copy control. */
function AuthFooter({ id, variant, command }: { id?: string; variant: AuthVariant; command: string }) {
  const { t } = useI18n();
  const [copyState, setCopyState] = useState<"idle" | "copied" | "unavailable">("idle");
  const codeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (copyState !== "copied") return;
    const timer = setTimeout(() => setCopyState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [copyState]);

  const handleCopy = async () => {
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(command);
        setCopyState("copied");
        return;
      } catch {
        // Fall through to honest selection fallback when clipboard is blocked (e.g. plain HTTP).
      }
    }
    setCopyState("unavailable");
    const node = codeRef.current;
    if (node && typeof window.getSelection === "function" && typeof document.createRange === "function") {
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  };

  const copied = copyState === "copied";
  return (
    <footer data-auth-foot="" id={id} className="term-foot">
      <span>{t(variant === "setup" ? "auth.terminalSetup" : "auth.terminalLogin")}</span>
      <span className="term-reset-line">
        <span className="term-dollar" aria-hidden="true">
          $
        </span>
        <code ref={codeRef} className="select-all">
          {command}
        </code>
        <button
          type="button"
          data-copied={copied ? "true" : undefined}
          aria-label={t("auth.copyCommand", { command })}
          onClick={() => void handleCopy()}
          className="term-copy-btn"
        >
          <span>{t(copied ? "op.copiedShort" : "op.copy")}</span>
        </button>
      </span>
      <span aria-live="polite" className="sr-only">
        {copied ? t("op.copied") : copyState === "unavailable" ? t("auth.copyManual") : ""}
      </span>
    </footer>
  );
}
