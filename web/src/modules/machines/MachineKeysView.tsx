/**
 * Local SSH keys view (`/machines/keys`, spec 0118, T059, AC-037).
 */
import { KeyRound, Terminal } from "lucide-react";
import { Link } from "wouter";
import { LocalKeysTable } from "../../components/machines/LocalKeysTable.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import "./messages.ts";

export function MachineKeysView() {
  const { t } = useI18n();
  const data = useResource(() => api.machineKeys(), []);
  const keys = data.data?.keys ?? [];

  return (
    <>
      <PageHeader
        title={t("mach.keys.title")}
        description={t("mach.keys.sub")}
        icon={KeyRound}
        actions={
          <Button variant="primary" asChild>
            <Link href="/machines/keys/new">
              <Terminal size={16} aria-hidden="true" />
              {t("mach.newKey")}
            </Link>
          </Button>
        }
      />

      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={Boolean(data.data)}
        skeleton={<Skeleton className="h-48 w-full" />}
        error={t("mach.keys.error")}
        onRetry={data.reload}
      >
        {keys.length > 0 ? (
          <div style={enter(1)} className="enter-rise min-w-0">
            <LocalKeysTable keys={keys} />
          </div>
        ) : (
          <EmptyNote
            className="max-w-none"
            icon={KeyRound}
            title={t("mach.keys.emptyTitle")}
            body={t("mach.keys.emptyBody")}
            action={
              <Button variant="primary" asChild>
                <Link href="/machines/keys/new">
                  <Terminal size={16} aria-hidden="true" />
                  {t("mach.newKey")}
                </Link>
              </Button>
            }
          />
        )}
      </RegionState>
    </>
  );
}
