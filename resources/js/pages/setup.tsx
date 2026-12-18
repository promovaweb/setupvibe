/**
 * Mockup Inertia page for the Setup screen (spec 0082, T008).
 */
import { usePage } from "@inertiajs/react";
import { SetupPage } from "../../../web/src/features/setup/SetupPage.tsx";
import { ErrorNote } from "../../../web/src/components/ui/misc.tsx";
import { useI18n } from "../../../web/src/lib/i18n.tsx";
import type { MockupWorldData } from "../../../mockup/lib/world.ts";
import { MockupScreen } from "../lib/mockup-shell.tsx";

function SetupWithVariantError({ errorKey }: { errorKey?: string }) {
  const { t } = useI18n();
  return (
    <div className="relative min-h-dvh">
      {errorKey ? (
        <div className="mx-auto max-w-2xl px-6 pt-6">
          <ErrorNote message={t(errorKey)} hint={t("setup.codeHelp")} />
        </div>
      ) : null}
      <SetupPage />
    </div>
  );
}

export default function MockupSetupPage() {
  const { props } = usePage<{ world?: MockupWorldData }>();
  return (
    <MockupScreen chrome="auth">
      <SetupWithVariantError errorKey={props.world?.setupErrorKey} />
    </MockupScreen>
  );
}
