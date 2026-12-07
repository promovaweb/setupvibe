/**
 * First run (`/setup`): creates the only account of the installation. Once
 * the account exists the session is read again and the router opens the
 * dashboard, or the login when another tab created the account first.
 */
import { useApp } from "../../app/state.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { AuthLayout } from "../auth/AuthLayout.tsx";
import { SetupForm } from "./SetupForm.tsx";

export function SetupPage() {
  const { t } = useI18n();
  const { refresh, setNotice } = useApp();
  return (
    <AuthLayout title={t("setup.title")} lead={t("setup.lead")} variant="setup">
      <SetupForm
        onCreated={() => void refresh()}
        onTaken={() => {
          setNotice("setup.taken");
          void refresh();
        }}
      />
    </AuthLayout>
  );
}
