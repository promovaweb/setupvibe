/**
 * Split page of the two screens outside the shell, the first run and the
 * login (spec 0037, FR-001 and FR-002): the brand panel with its photograph
 * on the left and the form on the right, in a column of up to 420px. Below
 * 60rem the panel becomes a short band on top and the form follows, with
 * its first field in view without scrolling. Over plain HTTP from outside
 * this machine and the Tailscale range the warning that the connection is
 * not encrypted stays above the form.
 */
import type { ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { BrandPanel, type PanelVariant } from "../../components/auth/BrandPanel.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { insecureOrigin } from "../../lib/validate.ts";

export function AuthLayout({ title, lead, variant, children }: { title: string; lead: string; variant: PanelVariant; children: ReactNode }) {
  const { t } = useI18n();
  const insecure = insecureOrigin(location.protocol, location.hostname);
  return (
    <div className="grid min-h-dvh grid-cols-1 grid-rows-[auto_minmax(0,1fr)] bg-paper lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:grid-rows-1">
      <BrandPanel variant={variant} />
      <main className="flex w-full justify-center px-4 py-8 sm:px-6 lg:items-center lg:py-12">
        <div className="flex w-full max-w-[26.25rem] flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl leading-tight font-bold">{title}</h1>
            <p className="text-ink-2">{lead}</p>
          </div>
          {insecure ? (
            <p role="note" className="flex items-start gap-2 rounded-sm border border-warn px-3 py-2 text-sm text-warn">
              <ShieldAlert size={16} aria-hidden="true" className="mt-0.5" />
              {t("app.insecure")}
            </p>
          ) : null}
          {children}
        </div>
      </main>
    </div>
  );
}
