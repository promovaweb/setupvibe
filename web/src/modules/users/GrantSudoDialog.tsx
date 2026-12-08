/**
 * Choice of the sudo an account gets (spec 0034, FR-004): with or without a
 * password. It changes the permission of an existing account, so it asks
 * first and then hands the request of `user sudo` to the plan.
 */
import { ListChecks } from "lucide-react";
import { useId, useState } from "react";
import type { OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { useI18n } from "../../lib/i18n.tsx";

export function GrantSudoDialog({ name, onClose, onPlan }: { name: string; onClose(): void; onPlan(ask: OperationAsk): void }) {
  const { t } = useI18n();
  const group = useId();
  const [nopasswd, setNopasswd] = useState(false);
  const title = t("users.op.grant", { name });
  return (
    <Dialog
      role="alertdialog"
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{t("op.cancel")}</Button>
          <Button variant="primary" onClick={() => onPlan({ title, done: t("accounts.done"), request: { command: ["user", "sudo"], args: [name], options: nopasswd ? { nopasswd: true } : {} } })}>
            <ListChecks size={16} aria-hidden="true" />
            {t("op.review")}
          </Button>
        </>
      }
    >
      <fieldset className="flex flex-col gap-3">
        <legend className="pb-2 text-ink-2">{t("users.grantBody")}</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name={group} className="size-4 accent-accent" checked={!nopasswd} onChange={() => setNopasswd(false)} />
          {t("accounts.sudo")}
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name={group} className="size-4 accent-accent" checked={nopasswd} onChange={() => setNopasswd(true)} />
          {t("accounts.nopasswd")}
        </label>
      </fieldset>
    </Dialog>
  );
}
