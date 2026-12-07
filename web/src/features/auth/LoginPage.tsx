/**
 * Login screen (`/login`). After the sign-in the session is read again and
 * the router sends the person to the path of `next`, when it is a path of
 * the web. A session that ended by itself is explained above the form.
 */
import { useApp } from "../../app/state.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { AuthLayout } from "./AuthLayout.tsx";
import { LoginForm } from "./LoginForm.tsx";

export function LoginPage() {
  const { t } = useI18n();
  const { expired, notice, refresh } = useApp();
  const message = expired ? t("login.expired") : notice ? t(notice) : "";
  return (
    <AuthLayout title={t("login.title")} lead={t("login.lead")} variant="login">
      {message ? (
        <Alert role="status" className="mb-4 grid-cols-1">
          <AlertDescription className="col-start-1">{message}</AlertDescription>
        </Alert>
      ) : null}
      <LoginForm onSignedIn={() => void refresh()} />
    </AuthLayout>
  );
}
