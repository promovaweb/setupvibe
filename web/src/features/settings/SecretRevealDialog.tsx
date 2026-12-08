/**
 * The one time a generated secret is shown (spec 0033, FR-012): the value in
 * a monospaced block that can be selected, the copy button and the sentence
 * that it does not appear again. The value lives only in the state of this
 * dialog and is gone when it closes.
 */
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { useI18n } from "../../lib/i18n.tsx";

export function SecretRevealDialog({ title, value, onClose }: { title: string; value: string; onClose(): void }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState<"copied" | "copyFailed">();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied("copied");
    } catch {
      setCopied("copyFailed");
    }
  };
  return (
    <Dialog
      title={title}
      onClose={onClose}
      secret
      footer={
        <>
          <Button onClick={() => void copy()}>
            <Copy size={16} aria-hidden="true" />
            {t("secret.copy")}
          </Button>
          <Button variant="primary" onClick={onClose}>
            <Check size={16} aria-hidden="true" />
            {t("secret.done")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <code className="block rounded-sm border border-rule bg-paper-2 p-3 font-mono text-sm break-all select-all">{value}</code>
        <p className="font-medium text-warn">{t("secret.once")}</p>
        <p className="min-h-[1lh] text-sm text-ink-2">{copied ? <span role="status">{t(`secret.${copied}`)}</span> : null}</p>
      </div>
    </Dialog>
  );
}
