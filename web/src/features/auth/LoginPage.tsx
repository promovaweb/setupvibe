/**
 * Login screen (`/login`, spec 0112). After sign-in the session is read again
 * and the router returns the user to the requested path. A session that ended
 * by itself (or an account created in another tab) is shown as a status banner
 * inside the Terminal frame above the prompt. When locked (423), the footer
 * strip hides so `setupvibe service reset-pin` appears only once.
 */
import { useState } from "react";
import { Clock } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { AuthLayout } from "./AuthLayout.tsx";
import { LoginForm } from "./LoginForm.tsx";

const FOOTER_ID = "term-reset-hint";

export function LoginPage() {
  const { t } = useI18n();
  const { expired, notice, refresh } = useApp();
  const [locked, setLocked] = useState(false);
  const message = expired ? t("login.expired") : notice ? t(notice) : "";

  const banner = message ? (
    <Alert role="status" className="term-alert-info">
      <Clock aria-hidden="true" />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  ) : undefined;

  return (
    <AuthLayout title={t("login.title")} lead={t("login.lead")} variant="login" banner={banner} hideFooter={locked} footerId={FOOTER_ID}>
      <LoginForm onSignedIn={() => void refresh()} onLockChange={setLocked} footerId={locked ? undefined : FOOTER_ID} />
    </AuthLayout>
  );
}
