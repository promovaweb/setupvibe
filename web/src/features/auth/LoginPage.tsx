/**
 * Login screen (`/login`). After the sign-in the session is read again and
 * the router sends the person to the path of `next`, when it is a path of
 * the web. A session that ended by itself is explained above the form.
 */
import { useApp } from "../../app/state.tsx";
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
        <p role="status" className="rounded-sm border border-rule bg-paper-2 px-3 py-2 text-sm">
          {message}
        </p>
      ) : null}
      <LoginForm onSignedIn={() => void refresh()} />
    </AuthLayout>
  );
}
