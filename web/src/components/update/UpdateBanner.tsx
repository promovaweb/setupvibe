/**
 * Update banner of the web shell (spec 0038, viewspec 0016).
 *
 * One quiet strip at the top of the content of every signed-in screen, for
 * the three moments of an update: a published version (the changelog and
 * the installer to copy), a newer binary on disk while the service still
 * runs the old one (the restart command to copy) and a restarted service
 * while this page still runs the old interface (the Reload button). The
 * first two can be dismissed for that version; the reload one cannot, and
 * the page never reloads by itself. The strip is fluid like the content
 * (spec 0044, FR-001), takes the soft fill of its kind (the accent for a
 * version, the warning for a restart) and its content wraps at phone width.
 */
import { useMemo, useState } from "react";
import { ArrowUpCircle, RefreshCw, RotateCw, X } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { noticeFor, pageReload, readDismissed, saveDismissed, type Dismissed } from "../../lib/update.ts";
import { OperationDialog, type OperationAsk } from "../operation/OperationDialog.tsx";
import { Button } from "../ui/button.tsx";
import { CopyCommand } from "../ui/copy.tsx";

export function UpdateBanner() {
  const { t } = useI18n();
  const { system, loadedVersion, refresh } = useApp();
  const [dismissed, setDismissed] = useState<Dismissed>(() => readDismissed());
  const [ask, setAsk] = useState<OperationAsk>();
  const notice = useMemo(() => noticeFor(system, loadedVersion, dismissed), [system, loadedVersion, dismissed]);
  if (!notice) return null;

  const dismiss = () => {
    saveDismissed(notice);
    setDismissed((current) => (notice.kind === "available" ? { ...current, available: notice.version } : notice.kind === "restart" ? { ...current, restart: notice.version } : current));
  };

  const Icon = notice.kind === "available" ? ArrowUpCircle : notice.kind === "restart" ? RotateCw : RefreshCw;
  const title =
    notice.kind === "available"
      ? t("upd.available", { version: notice.version })
      : notice.kind === "restart"
        ? t("upd.restart", { version: notice.version })
        : t("upd.reloaded", { version: notice.version });

  return (
    <div role="status" aria-live="polite" data-update-banner={notice.kind} className={notice.kind === "restart" ? "border-b border-rule bg-warn-soft" : "border-b border-rule bg-accent-soft"}>
      <div className="page-enter flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 lg:px-6 2xl:px-8">
        <p className="flex min-w-0 flex-1 basis-64 items-start gap-2 text-sm font-medium text-ink">
          <Icon size={18} aria-hidden="true" className={notice.kind === "restart" ? "mt-px shrink-0 text-warn" : "mt-px shrink-0 text-accent"} />
          <span className="min-w-0">{title}</span>
          {notice.kind === "available" ? (
            <span className="num shrink-0 rounded-sm border border-rule bg-well px-1.5 py-0.5 text-xs font-normal text-ink-2">
              {`v${notice.current} → v${notice.version}`}
            </span>
          ) : null}
        </p>
        {notice.kind === "available" ? (
          <Button
            variant="primary"
            onClick={() =>
              setAsk({
                title: t("upd.upgradeTitle", { version: notice.version }),
                request: { command: ["upgrade"], args: [] },
                done: t("upd.upgradeDone", { version: notice.version }),
              })
            }
          >
            <ArrowUpCircle size={16} aria-hidden="true" />
            {t("upd.upgradeNow")}
          </Button>
        ) : null}
        {notice.kind === "available" && notice.changelog ? (
          <a href={notice.changelog} target="_blank" rel="noreferrer" className="text-sm font-medium text-accent underline underline-offset-2 hover:text-ink">
            {t("upd.changelog")}
          </a>
        ) : null}
        {notice.kind === "reload" ? (
          <Button variant="primary" onClick={() => pageReload.run()}>
            <RefreshCw size={16} aria-hidden="true" />
            {t("upd.reload")}
          </Button>
        ) : (
          <Button variant="ghost" size="icon" aria-label={t("upd.dismiss")} title={t("upd.dismiss")} onClick={dismiss}>
            <X size={18} aria-hidden="true" />
          </Button>
        )}
        {notice.kind !== "reload" ? (
          <div className="flex w-full basis-full flex-col gap-1">
            <span className="text-xs text-ink-2">
              {t(notice.kind === "available" ? "upd.installHint" : notice.mode === "systemd" ? "upd.restartHint" : "upd.restartManual")}
            </span>
            <CopyCommand command={notice.command} label={t(notice.kind === "available" ? "upd.installHint" : "upd.restartHint")} />
          </div>
        ) : null}
      </div>
      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) void refresh();
          }}
        />
      ) : null}
    </div>
  );
}
