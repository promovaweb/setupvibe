/**
 * Page of the two screens outside the shell, the first run and the login:
 * the wordmark, a title, one column of up to 420px and, over plain HTTP from
 * outside this machine and the Tailscale range, the warning that the
 * connection is not encrypted.
 */
import type { ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { useI18n } from "../../lib/i18n.tsx";
import { insecureOrigin } from "../../lib/validate.ts";

export function AuthLayout({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  const { t } = useI18n();
  const insecure = insecureOrigin(location.protocol, location.hostname);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[26.25rem] flex-col justify-center gap-6 px-4 py-10">
      <p className="font-display text-xl font-extrabold">SetupVibe</p>
      <div>
        <h1 className="text-2xl leading-tight font-bold">{title}</h1>
        <p className="text-ink-2">{lead}</p>
      </div>
      {insecure ? (
        <p role="note" className="flex items-start gap-2 rounded-sm border border-warn px-3 py-2 text-sm text-warn">
          <ShieldAlert size={16} aria-hidden="true" className="mt-0.5" />
          {t("app.insecure")}
        </p>
      ) : null}
      {children}
    </main>
  );
}
