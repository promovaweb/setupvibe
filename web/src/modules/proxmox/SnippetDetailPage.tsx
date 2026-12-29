/**
 * Full-page detail for one Proxmox cloud-init snippet
 * (`/proxmox/:connection/snippets/:node/:volume`, spec 0111, Lote U3).
 */
import { useId, useState } from "react";
import { ArrowLeft, FileCog, Info, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api, ApiError } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import { snippetId } from "./files.ts";
import { failureKey, failureKind } from "./model.ts";
import { serverHref } from "./routes.ts";
import { SnippetUsers } from "./SnippetDetail.tsx";
import { SnippetDialog } from "./SnippetDialog.tsx";
import { SnippetRemoveDialog } from "./SnippetRemoveDialog.tsx";
import { useNodeRead } from "./useNodeRead.ts";

export function SnippetDetailPage() {
  const { t, language } = useI18n();
  const [, navigate] = useLocation();
  const params = useParams<{ connection?: string; node?: string; volume?: string }>();
  const connection = decodeSegment(params.connection);
  const node = decodeSegment(params.node);
  const volume = decodeSegment(params.volume);
  const backHref = serverHref(connection, "snippets");
  const whyId = useId();

  const [turn, setTurn] = useState(0);
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<{ action: "edit"; content: string } | { action: "remove" }>();

  const list = useResource(async () => {
    try {
      setFailure(undefined);
      return await api.proxmoxSnippets(connection);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);

  const server = useResource(() => api.proxmox().catch(() => undefined), [connection]);
  const guests = server.data?.connections.find((entry) => entry.name === connection)?.guests ?? [];
  const snippet = list.data?.snippets.find((entry) => entry.node === node && entry.volume === volume);

  const read = useNodeRead(
    connection,
    snippet ? `${snippetId(connection, snippet)}/${turn}` : `missing/${turn}`,
    () => (snippet ? api.proxmoxSnippetContent(connection, snippet.volume, snippet.node) : Promise.resolve(undefined)),
  );
  const content = read.value?.snippet;
  const told = read.cause instanceof ApiError && read.cause.status === 409 ? read.cause.details?.path : undefined;
  const path = typeof told === "string" ? told : undefined;
  const contentReason = failureKey(failureKind(read.cause));
  const listReason = failureKey(failureKind(failure));

  const reload = () => {
    list.reload();
    setTurn((value) => value + 1);
  };

  return (
    <>
      <PageHeader
        title={snippet?.name ?? volume}
        icon={FileCog}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
            {snippet ? (
              <>
                <Button disabled={!content} aria-describedby={content ? undefined : whyId} onClick={() => content && setAsked({ action: "edit", content: content.content })}>
                  <Pencil size={16} aria-hidden="true" />
                  {t("pve.edit")}
                </Button>
                <Button variant="danger" onClick={() => setAsked({ action: "remove" })}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("pve.removeShort")}
                </Button>
              </>
            ) : null}
            <Button type="button" onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </div>
        }
      />

      {list.loading && !snippet ? (
        <DetailSkeleton />
      ) : list.failed && !list.data ? (
        <ErrorNote message={t(listReason)} hint={t(listReason === "pve.err.forbidden" ? "pve.fl.allocate" : `${listReason}.fix`)} retryLabel={t("app.retry")} onRetry={reload} />
      ) : snippet ? (
        <div className="flex flex-col gap-gutter">
          {!content ? (
            <p id={whyId} className="text-sm text-ink-2">
              {t(path ? "pve.fl.localOnly" : "pve.fl.contentWait")}
            </p>
          ) : null}
          <Panel aria-labelledby="sv-pve-snippet-facts" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-snippet-facts" title={t("pve.dt.details")} icon={FileCog} />
            <div className="p-4">
              <Facts
                columns
                rows={[
                  [t("pve.storage"), snippet.storage],
                  [t("pve.node"), snippet.node],
                  [t("pve.fl.size"), snippet.sizeBytes === null ? null : <span className="num">{bytes(snippet.sizeBytes, language)}</span>],
                  [t("pve.fl.usedBy"), <SnippetUsers usedBy={snippet.usedBy} connection={connection} />],
                ]}
              />
            </div>
          </Panel>
          <Panel style={enter(2)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-snippet-content" title={t(path ? "pve.fl.path" : "pve.fl.content")} icon={FileCog} />
            <div className="flex flex-col gap-3 p-4">
              {content ? (
                <>
                  <pre role="region" aria-label={t("pve.fl.content")} tabIndex={0} className="max-h-[26rem] min-h-24 overflow-auto rounded-md border border-rule bg-well px-3 py-2.5 font-mono text-sm leading-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                    {content.content}
                  </pre>
                  <p className="flex items-start gap-2 text-sm text-ink-2">
                    <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                    {t("pve.fl.masked")}
                  </p>
                </>
              ) : path ? (
                <CopyCommand command={path} label={t("pve.fl.path")} />
              ) : read.failed ? (
                <ErrorNote message={t("pve.fl.contentError")} hint={`${t(contentReason)} ${t(`${contentReason}.fix`)}`} retryLabel={t("app.retry")} onRetry={read.reload} />
              ) : (
                <div role="status" aria-label={t("app.loading")} aria-busy="true">
                  <Skeleton className="h-40 w-full" />
                </div>
              )}
            </div>
          </Panel>
        </div>
      ) : (
        <EmptyNote
          className="max-w-none"
          icon={FileCog}
          title={t("pve.dt.notFound.snippet")}
          body={t("pve.dt.notFoundBody", { id: volume, name: connection })}
          action={
            <Button variant="primary" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
          }
        />
      )}

      {asked?.action === "edit" && snippet ? (
        <SnippetDialog
          connection={connection}
          snippet={snippet}
          content={asked.content}
          targets={[]}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {asked?.action === "remove" && snippet ? (
        <SnippetRemoveDialog
          connection={connection}
          snippet={snippet}
          guests={guests}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) navigate(backHref);
          }}
        />
      ) : null}
    </>
  );
}
