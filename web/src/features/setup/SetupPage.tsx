/**
 * First run (`/setup`, spec 0112): creates the only account of the
 * installation inside the shared Terminal frame. Once created, the session is
 * read again and opens the dashboard, or redirects to login if another tab
 * created the account first.
 */
import { useApp } from "../../app/state.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { AuthLayout } from "../auth/AuthLayout.tsx";
import { SetupForm } from "./SetupForm.tsx";

const FOOTER_ID = "reg-cmd-help";

export function SetupPage() {
  const { t } = useI18n();
  const { refresh, setNotice } = useApp();
  return (
    <AuthLayout title={t("setup.title")} lead={t("setup.lead")} variant="setup" footerId={FOOTER_ID}>
      <SetupForm
        footerId={FOOTER_ID}
        onCreated={() => void refresh()}
        onTaken={() => {
          setNotice("setup.taken");
          void refresh();
        }}
      />
    </AuthLayout>
  );
}
