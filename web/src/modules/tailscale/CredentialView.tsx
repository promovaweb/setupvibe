/**
 * Credential view inside the Tailscale module (`/tailscale/credential`, spec 0117, T040).
 */
import { KeyRound, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { CredentialSummary } from "../../components/tailscale/CredentialSummary.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import "./network-messages.ts";

function CredentialSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-gutter xl:grid-cols-12">
      <div className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-5">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
      <div className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-7">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    </div>
  );
}

export function CredentialView() {
  const { t } = useI18n();
  const data = useResource(api.tailscaleCredential, []);
  const credential = data.data;

  return (
    <RegionState
      loading={data.loading}
      failed={data.failed}
      ready={!!credential}
      skeleton={<CredentialSkeleton />}
      error={t("tsn.cred.error")}
      onRetry={data.reload}
      empty={!!credential && !credential.configured}
      whenEmpty={
        <EmptyNote
          className="max-w-none"
          icon={KeyRound}
          title={t("tsn.cred.emptyTitle")}
          body={t("tsn.cred.emptyBody")}
          action={
            <Button variant="primary" asChild>
              <Link href="/tailscale/credential/connect">
                <KeyRound size={16} aria-hidden="true" />
                {t("tsn.cred.connect")}
              </Link>
            </Button>
          }
        />
      }
    >
      {credential?.configured ? (
        <div style={enter(1)} className="enter-rise flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="primary" asChild>
              <Link href="/tailscale/credential/connect">
                <KeyRound size={16} aria-hidden="true" />
                {t("tsn.cred.replace")}
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/tailscale/credential/remove">
                <Trash2 size={16} aria-hidden="true" />
                {t("tsn.cred.remove")}
              </Link>
            </Button>
          </div>
          <CredentialSummary credential={credential} />
        </div>
      ) : null}
    </RegionState>
  );
}
