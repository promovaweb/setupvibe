/**
 * Real FAQ column beside the New User form (`/users/new`, spec 0060, FR-006).
 * Every answer reflects the actual behavior implemented in `shared/users/create.ts`,
 * `shared/users/ssh-key.ts` and `shared/commands/user.ts`.
 */
import { CircleHelp } from "lucide-react";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";

const FAQ_KEYS = ["what", "sudo", "password", "ssh", "docker", "undo"] as const;

export function UserCreateFaq() {
  const { t } = useI18n();
  return (
    <Panel aria-labelledby="sv-user-faq" className="h-full">
      <PanelHeader id="sv-user-faq" title={t("users.faqTitle")} icon={CircleHelp} />
      <div className="flex flex-col gap-4 p-4">
        <p className="text-sm text-ink-2">{t("users.faqSubtitle")}</p>
        <dl className="flex flex-col divide-y divide-rule">
          {FAQ_KEYS.map((key, index) => (
            <div key={key} className={index === 0 ? "pb-3.5" : "py-3.5 last:pb-0"}>
              <dt className="text-sm font-semibold text-ink">{t(`users.faq.${key}.q`)}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-ink-2">{t(`users.faq.${key}.a`)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Panel>
  );
}
