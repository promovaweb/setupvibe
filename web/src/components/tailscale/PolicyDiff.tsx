/**
 * Policy HuJSON diff and pasteable snippet for `/tailscale/network/prepare`
 * (spec 0117, T041).
 */
import { useEffect, useState } from "react";
import { Check, CircleAlert, Copy, FileDiff, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "../ui/alert.tsx";
import { Button } from "../ui/button.tsx";
import { Panel, PanelHeader } from "../ui/misc.tsx";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { TailscaleNetworkPolicyData } from "../../lib/types.ts";
import "../../modules/tailscale/network-messages.ts";

export interface PolicyDiffProps {
  policy: TailscaleNetworkPolicyData;
}

export function PolicyDiff({ policy }: PolicyDiffProps) {
  const { t } = useI18n();
  const hasDiff = Boolean(policy.diff);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copySnippet = async () => {
    try {
      await navigator.clipboard.writeText(policy.snippet);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {policy.reason ? (
        <Alert variant="warning" role="status">
          <AlertDescription className="flex items-start gap-2">
            <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>{policy.reason}</span>
          </AlertDescription>
        </Alert>
      ) : null}

      {hasDiff ? (
        <Panel aria-labelledby="sv-tsn-policy-diff">
          <PanelHeader id="sv-tsn-policy-diff" title={t("tsn.prepare.diffTitle")} icon={FileDiff}>
            {policy.validation ? (
              <StatusBadge tone={policy.validation.ok ? "ok" : "error"}>
                {policy.validation.ok ? t("tsn.prepare.validOk") : t("tsn.prepare.validFail")}
              </StatusBadge>
            ) : null}
          </PanelHeader>
          <div className="flex flex-col gap-3 p-4">
            <pre className="overflow-x-auto rounded-md border border-rule bg-well p-3 font-mono text-xs text-ink">
              <code>{policy.diff}</code>
            </pre>
            {policy.validation && !policy.validation.ok && policy.validation.message ? (
              <p role="alert" className="flex items-start gap-2 text-sm text-error">
                <CircleAlert size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span>{policy.validation.message}</span>
              </p>
            ) : null}
          </div>
        </Panel>
      ) : null}

      <Panel aria-labelledby="sv-tsn-policy-snippet">
        <PanelHeader id="sv-tsn-policy-snippet" title={t("tsn.prepare.snippetTitle")} icon={FileDiff}>
          <div className="flex items-center gap-1">
            <Button type="button" data-copied={copied ? "true" : undefined} onClick={() => void copySnippet()} className={cn("min-w-24", copied && "border-ok text-ok")}>
              {copied ? <Check size={15} strokeWidth={2.5} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              {t(copied ? "op.copiedShort" : "op.copy")}
            </Button>
            <span aria-live="polite" className="sr-only">
              {copied ? t("op.copied") : ""}
            </span>
          </div>
        </PanelHeader>
        <div className="flex flex-col gap-3 p-4">
          <p className="text-sm text-ink-2">{t("tsn.prepare.snippetHelp")}</p>
          <pre className="overflow-x-auto rounded-md border border-rule bg-well p-3 font-mono text-xs text-ink">
            <code>{policy.snippet}</code>
          </pre>
        </div>
      </Panel>
    </div>
  );
}
