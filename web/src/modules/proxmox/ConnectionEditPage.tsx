/**
 * Page that edits a Proxmox server (`/proxmox/:connection/connection/edit`,
 * spec 0120): the form filled in with its address, token id and certificate
 * check, the secret empty to keep the one in the vault. The name stays as it
 * is: it is the key of the history, of these addresses and of the vault.
 * Saved, it goes back to the page of the server, which reads the new data.
 * A local server has nothing to edit, and an unknown one says so.
 */
import { ArrowLeft, SearchX } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxConnectionEdit } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { ConnectionEditForm } from "./ConnectionForm.tsx";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import { serverHref } from "./routes.ts";

interface ConnectionEditPageProps {
  /** The server; by default, the one of the address. */
  connection?: string;
  load?: typeof api.proxmox;
  save?(name: string, body: ProxmoxConnectionEdit): Promise<unknown>;
}

export function ConnectionEditPage({ connection: given, load = api.proxmox, save }: ConnectionEditPageProps) {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const params = useParams<{ connection?: string }>();
  const connection = given ?? decodeSegment(params.connection);
  const data = useResource(load, []);
  const server = data.data?.connections.find((entry) => entry.name === connection);
  const back = serverHref(connection);
  const missing = (
    <EmptyNote
      icon={SearchX}
      title={t(server ? "pve.ed.local" : "pve.srv.missing")}
      body={server ? t("pve.ed.localBody") : t("pve.srv.missingBody", { name: connection })}
      className="max-w-none"
      action={
        <Button asChild variant="primary">
          <Link href={server ? back : "/proxmox"}>
            <ArrowLeft size={16} aria-hidden="true" />
            {t("pve.back")}
          </Link>
        </Button>
      }
    />
  );
  return (
    <>
      <PageHeader
        title={t("pve.ed.title", { name: connection })}
        icon={conceptIcon("proxmox")}
        meta={<p className="max-w-prose text-sm text-ink-2">{t("pve.ed.lead")}</p>}
        actions={
          <Button asChild>
            <Link href={back}>
              <ArrowLeft size={16} aria-hidden="true" />
              <ActionText>{t("pve.srv.back", { name: connection })}</ActionText>
            </Link>
          </Button>
        }
      />
      <RegionState loading={data.loading} failed={data.failed} ready={!!data.data} skeleton={<DetailSkeleton />} error={t("pve.error")} errorHint={t("pve.errorHint")} onRetry={data.reload}>
        {server && server.mode === "api" ? (
          <div style={enter(1)} className="enter-rise min-w-0">
            <Panel className="p-4 @container sm:p-6">
              <ConnectionEditForm connection={server} save={save} onCancel={() => navigate(back)} onSaved={() => navigate(back)} />
            </Panel>
          </div>
        ) : (
          missing
        )}
      </RegionState>
    </>
  );
}
