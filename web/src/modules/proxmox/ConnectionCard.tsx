/**
 * One Proxmox server of the band at the top of the module (spec 0090, T047):
 * its state, where it answers, what failed and the two actions it takes, test
 * edit (spec 0120, a page of its own) and remove. Each server carries its own error, so one that is down leaves
 * the others on the page. Removing asks the name typed in full and says
 * Proxmox stays as it is: only the connection of SetupVibe goes away.
 */
import { useMemo } from "react";
import { Pencil, PlugZap, ShieldAlert, Trash2, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { HeaderIcon, PANEL_TITLE } from "../../components/ui/misc.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxConnection } from "../../lib/types.ts";
import { failureKey } from "./model.ts";
import { connectionEditHref, serverHref } from "./routes.ts";

interface ConnectionCardProps {
  connection: ProxmoxConnection;
  onTest(): void;
  onRemove(): void;
}

export function ConnectionCard({ connection, onTest, onRemove }: ConnectionCardProps) {
  const { t, language } = useI18n();
  const { name, error } = connection;
  const on = connection.guests.filter((guest) => guest.status === "running").length;
  return (
    <article aria-label={name} data-connection={name} className="relative flex min-w-0 flex-col gap-3 rounded-lg border border-rule bg-raised p-4 transition-colors duration-(--dur-micro) hover:bg-well">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <HeaderIcon icon={conceptIcon("proxmox")} />
          <h3 className={`${PANEL_TITLE} min-w-0 break-words`}>
            <Link href={serverHref(name)} className="text-ink no-underline after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus">
              {name}
            </Link>
          </h3>
        </div>
        <StatusBadge tone={error ? "error" : "ok"}>{t(error ? "pve.c.failed" : "pve.c.connected")}</StatusBadge>
      </div>
      {error ? (
        <div className="flex items-start gap-2 rounded-sm border border-error-line bg-error-soft px-3 py-2 text-sm text-error">
          <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="font-medium">{t(failureKey(error.kind, error.reason))}</p>
            <p className="text-ink-2">{t(`${failureKey(error.kind, error.reason)}.fix`)}</p>
          </div>
        </div>
      ) : null}
      {connection.mode === "api" && !connection.tlsVerify ? (
        <Alert variant="warning">
          <ShieldAlert aria-hidden="true" />
          <AlertDescription>{t("pve.tls.warn")}</AlertDescription>
        </Alert>
      ) : null}
      <Facts
        short
        rows={[
          [t("pve.f.url"), connection.url ? <span className="font-mono text-sm break-all">{connection.url}</span> : t("pve.mode.local")],
          [t("pve.c.version"), connection.version ? <span className="num">{connection.version}</span> : undefined],
          [t("pve.c.tested"), connection.testedAt ? <span className="num">{dateTime(connection.testedAt, language)}</span> : t("pve.c.never")],
          ...(error ? [] : ([[t("pve.guests.short"), t("pve.c.onOf", { on, total: connection.guests.length })]] as const)),
        ]}
      />
      <div className="relative z-10 mt-auto flex flex-wrap gap-2 pt-1">
        <Button aria-label={t("pve.testOf", { name })} onClick={onTest}>
          <PlugZap size={16} aria-hidden="true" />
          {t("pve.test")}
        </Button>
        {connection.mode === "api" ? (
          <Button asChild variant="ghost">
            <Link href={connectionEditHref(name)} aria-label={t("pve.ed.of", { name })}>
              <Pencil size={16} aria-hidden="true" />
              {t("pve.ed.short")}
            </Link>
          </Button>
        ) : null}
        <Button variant="ghost" aria-label={t("pve.removeOf", { name })} onClick={onRemove}>
          <Trash2 size={16} aria-hidden="true" />
          {t("pve.removeShort")}
        </Button>
      </div>
    </article>
  );
}

interface ConnectionDialogProps {
  name: string;
  onClose(changed: boolean): void;
}

/** Tests a server: signs in with the kept token and reads the version and the nodes. */
export function ConnectionTestDialog({ name, onClose }: ConnectionDialogProps) {
  const { t } = useI18n();
  const ask = useMemo<OperationAsk>(
    () => ({
      title: t("pve.testOf", { name }),
      request: { command: ["proxmox", "connection", "test"], args: [name] },
      done: t("pve.testDone", { name }),
      summary: (view) => {
        const data = view.result?.data;
        const nodes = data?.nodes;
        return [
          ...(typeof data?.version === "string" ? [t("pve.testVersion", { version: data.version })] : []),
          ...(Array.isArray(nodes) ? [t("pve.testNodes", { n: nodes.length })] : typeof nodes === "number" ? [t("pve.testNodes", { n: nodes })] : []),
        ];
      },
    }),
    [name, t],
  );
  return <OperationDialog ask={ask} onClose={onClose} />;
}

export function ConnectionRemoveDialog({ name, onClose }: ConnectionDialogProps) {
  const { t } = useI18n();
  const ask = useMemo<OperationAsk>(
    () => ({
      title: t("pve.removeOf", { name }),
      request: { command: ["proxmox", "connection", "remove"], args: [name], options: { confirm: name } },
      warning: t("pve.removeWarn"),
      destructive: true,
      done: t("pve.removeDone", { name }),
      confirmName: { expected: name, label: t("pve.removeType"), help: t("pve.removeTypeHelp", { name }) },
    }),
    [name, t],
  );
  return <OperationDialog ask={ask} onClose={onClose} />;
}
