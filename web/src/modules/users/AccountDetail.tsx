/**
 * Details of one account (spec 0034, FR-003): groups, home, shell, the sudo
 * rules and the password dates Linux lets the service read, from
 * `GET /api/v1/users/<name>`. The list already answers the basics, so the
 * panel opens with them while the rest loads.
 */
import { ShieldPlus } from "lucide-react";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { AccountDetails, LinuxAccount } from "../../lib/types.ts";

const PASSWORD_STATE: Record<string, string> = { P: "accounts.passSet", PS: "accounts.passSet", L: "accounts.passLocked", LK: "accounts.passLocked", NP: "accounts.passEmpty" };

export function AccountDetail({ account, closeHref, onGrant }: { account: LinuxAccount; closeHref: string; onGrant(): void }) {
  const { t } = useI18n();
  const details = useResource<AccountDetails>(async () => {
    const answer = await api.user(account.name);
    return "account" in answer ? answer.account : answer;
  }, [account.name]);
  const full: AccountDetails = { ...account, ...details.data };
  const state = full.passwordStatus ? PASSWORD_STATE[full.passwordStatus] : undefined;
  return (
    <DetailPanel title={account.name} closeHref={closeHref} closeLabel={t("detail.close")} footer={
        <Button onClick={onGrant}>
          <ShieldPlus size={16} aria-hidden="true" />
          {t("users.grant")}
        </Button>
      }>
      <Facts
        rows={[
          ["UID", <span className="num">{account.uid}</span>],
          [t("accounts.home"), <span className="font-mono text-sm">{account.home}</span>],
          ["Shell", <span className="font-mono text-sm">{account.shell}</span>],
          [t("accounts.primary"), full.primary],
          [t("accounts.groups"), full.groups?.join(", ")],
        ]}
      />
      {details.loading && !details.data ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      ) : details.failed ? (
        <ErrorNote message={t("users.detailError")} retryLabel={t("app.retry")} onRetry={details.reload} />
      ) : (
        <Facts
          rows={[
            [t("accounts.sudoRules"), full.rules === undefined ? undefined : full.rules.length ? full.rules.map((rule) => <span key={rule} className="block font-mono text-sm">{rule}</span>) : t("accounts.none")],
            [t("accounts.passState"), state ? t(state) : full.passwordStatus],
            [t("accounts.changed"), full.changed],
            [t("accounts.expires"), full.expires],
            [t("accounts.inactive"), full.inactive],
            [t("accounts.accountExpires"), full.accountExpires],
            [t("accounts.minDays"), full.minDays],
            [t("accounts.maxDays"), full.maxDays],
            [t("accounts.warnDays"), full.warnDays],
          ]}
        />
      )}
    </DetailPanel>
  );
}
