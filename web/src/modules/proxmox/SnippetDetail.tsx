/**
 * One file of cloud-init beside the list (spec 0104, T029): where it is, the
 * machines that use it and its content, which the service already masked. The
 * API of Proxmox does not hand a content over: by a token the path on the
 * server takes its place, and Edit stays off with the reason.
 */
import { useId } from "react";
import { FileCog, Info, Pencil, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { ApiError } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxSnippet, ProxmoxSnippetContentData, ProxmoxSnippetUse } from "../../lib/types.ts";
import { machineName, partsText, snippetId } from "./files.ts";
import { failureKey, failureKind, guestHref } from "./model.ts";
import { useNodeRead } from "./useNodeRead.ts";

/** The machines that have the file, with the part each one takes from it. */
export function SnippetUsers({ usedBy, connection }: { usedBy: readonly ProxmoxSnippetUse[]; /** Links each one to its page; a dialog leaves it out. */ connection?: string }) {
  const { t } = useI18n();
  if (!usedBy.length) return <>{t("pve.fl.noneUses")}</>;
  return (
    <ul className="flex flex-col gap-1">
      {usedBy.map((guest) => (
        <li key={guest.vmid} className="flex flex-wrap items-baseline gap-x-2">
          {connection ? (
            <Link href={guestHref(connection, guest.vmid)} className="min-w-0 break-words text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
              {machineName(guest)}
            </Link>
          ) : (
            <span className="font-medium">{machineName(guest)}</span>
          )}
          <span className="text-ink-2">{partsText(guest.parts, t)}</span>
        </li>
      ))}
    </ul>
  );
}

export type LoadSnippetContent = (connection: string, volume: string, node: string) => Promise<ProxmoxSnippetContentData>;

interface SnippetDetailProps {
  connection: string;
  snippet: ProxmoxSnippet;
  closeHref: string;
  /** Changes when the page is read again. */
  turn: number;
  load: LoadSnippetContent;
  onEdit(content: string): void;
  onRemove(): void;
}

export function SnippetDetail({ connection, snippet, closeHref, turn, load, onEdit, onRemove }: SnippetDetailProps) {
  const { t, language } = useI18n();
  const whyId = useId();
  const { volume, node, name } = snippet;
  const read = useNodeRead(connection, `${snippetId(connection, snippet)}/${turn}`, () => load(connection, volume, node));
  const content = read.value?.snippet;
  const told = read.cause instanceof ApiError && read.cause.status === 409 ? read.cause.details?.path : undefined;
  const path = typeof told === "string" ? told : undefined;
  const reason = failureKey(failureKind(read.cause));
  return (
    <DetailPanel
      title={name}
      icon={FileCog}
      closeHref={closeHref}
      closeLabel={t("detail.close")}
      footer={
        <>
          <Button disabled={!content} aria-describedby={content ? undefined : whyId} onClick={() => content && onEdit(content.content)}>
            <Pencil size={16} aria-hidden="true" />
            {t("pve.edit")}
          </Button>
          <Button variant="danger" onClick={onRemove}>
            <Trash2 size={16} aria-hidden="true" />
            {t("pve.removeShort")}
          </Button>
          {content ? null : (
            <p id={whyId} className="w-full text-sm text-ink-2">
              {t(path ? "pve.fl.localOnly" : "pve.fl.contentWait")}
            </p>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4 wrap-anywhere">
        <Facts
          rows={[
            [t("pve.storage"), snippet.storage],
            [t("pve.node"), node],
            [t("pve.fl.size"), snippet.sizeBytes === null ? null : <span className="num">{bytes(snippet.sizeBytes, language)}</span>],
            [t("pve.fl.usedBy"), <SnippetUsers usedBy={snippet.usedBy} connection={connection} />],
          ]}
        />
        <section className="flex flex-col gap-2 border-t border-rule pt-4">
          <h3 className="text-sm font-medium">{t(path ? "pve.fl.path" : "pve.fl.content")}</h3>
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
            <ErrorNote message={t("pve.fl.contentError")} hint={`${t(reason)} ${t(`${reason}.fix`)}`} retryLabel={t("app.retry")} onRetry={read.reload} />
          ) : (
            <div role="status" aria-label={t("app.loading")} aria-busy="true">
              <Skeleton className="h-40 w-full" />
            </div>
          )}
        </section>
      </div>
    </DetailPanel>
  );
}

/** What a plan says about the machines whose configuration was not read. */
export function UncheckedNote({ names }: { names: string }) {
  const { t } = useI18n();
  if (!names) return null;
  return (
    <Alert variant="warning" role="note">
      <Info aria-hidden="true" />
      <AlertDescription>{t("pve.fl.unchecked", { names })}</AlertDescription>
    </Alert>
  );
}
