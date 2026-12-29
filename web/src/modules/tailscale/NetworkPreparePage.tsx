/**
 * Dedicated page to prepare the tailnet policy with `tag:setupvibe`
 * (`/tailscale/network/prepare`, spec 0117, T041, AC-027).
 */
import { useState } from "react";
import { ArrowLeft, CheckCircle2, FileDiff } from "lucide-react";
import { Link } from "wouter";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PolicyDiff } from "../../components/tailscale/PolicyDiff.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import "./network-messages.ts";

export function NetworkPreparePage() {
  const { t } = useI18n();
  const data = useResource(api.tailscaleNetworkPolicy, []);
  const [ask, setAsk] = useState<OperationAsk>();
  const policy = data.data;
  const canWrite = Boolean(policy && policy.status !== "present" && policy.diff && policy.validation?.ok !== false);

  const startWrite = () => {
    if (!canWrite) return;
    setAsk({
      title: t("tsn.prepare.write"),
      request: { command: ["tailscale", "network", "prepare"], args: [], options: {} },
      done: t("tsn.prepare.writeDone"),
    });
  };

  return (
    <>
      <PageHeader
        title={t("tsn.prepare.title")}
        description={t("tsn.prepare.sub")}
        icon={FileDiff}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/tailscale/network">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("tsn.back")}
              </Link>
            </Button>
            {canWrite ? (
              <Button variant="primary" onClick={startWrite}>
                <FileDiff size={16} aria-hidden="true" />
                {t("tsn.prepare.write")}
              </Button>
            ) : null}
          </>
        }
      />

      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={!!policy}
        skeleton={<Skeleton className="h-48 w-full" />}
        error={t("tsn.prepare.error")}
        onRetry={data.reload}
      >
        {policy?.status === "present" ? (
          <EmptyNote
            className="max-w-none"
            icon={CheckCircle2}
            title={t("tsn.prepare.readyTitle")}
            body={t("tsn.prepare.readyBody", { tag: policy.tag, tailnet: policy.tailnet })}
          />
        ) : policy ? (
          <div style={enter(1)} className="enter-rise">
            <PolicyDiff policy={policy} />
          </div>
        ) : null}
      </RegionState>

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) data.reload();
          }}
        />
      ) : null}
    </>
  );
}
