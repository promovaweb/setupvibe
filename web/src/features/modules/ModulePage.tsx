/**
 * Screen of a module whose web version belongs to spec 0034. It keeps the
 * route, the title and the description of the module and says, without
 * pretending, where the module is complete today: the terminal. Docker with
 * its access off explains why and points at the Settings.
 */
import { ArrowLeft, Compass, Lock, Settings, SquareTerminal } from "lucide-react";
import { Link, useLocation } from "wouter";
import { itemForPath, navItems } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { EmptyState } from "../../components/state/EmptyState.tsx";
import { buttonVariants } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";

export function ModulePage() {
  const { t } = useI18n();
  const { modules, session, system } = useApp();
  const [path] = useLocation();
  const item = itemForPath(navItems(modules, session?.dockerEnabled ?? false, false, system?.edition), path);

  if (!system) {
    return (
      <div aria-busy="true" className="flex flex-col gap-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24" />
      </div>
    );
  }
  if (!item) {
    return (
      <>
        <PageHeader title={t("module.notFound")} />
        <EmptyState
          icon={Compass}
          title={t("module.notFoundTitle")}
          reason={t("module.notFoundWhy", { path })}
          action={
            <Link href="/" className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("module.backHome")}
            </Link>
          }
        />
      </>
    );
  }
  const dockerOff = item.id === "docker" && item.disabled;
  return (
    <>
      <PageHeader title={t(item.labelKey)} description={item.subKey ? t(item.subKey) : undefined} />
      {dockerOff ? (
        <EmptyState
          icon={Lock}
          title={t("module.dockerOff")}
          reason={t("module.dockerOffHint")}
          action={
            <Link href="/settings#acessos" data-hit className={buttonVariants({ className: "no-underline" })}>
              <Settings size={16} aria-hidden="true" />
              {t("module.openSettings")}
            </Link>
          }
        />
      ) : (
        <EmptyState
          icon={SquareTerminal}
          title={t("module.pending")}
          reason={
            <>
              {t("module.pendingHint")} <code className="font-mono text-sm text-ink">setupvibe tui --tab {item.id}</code>
            </>
          }
        />
      )}
    </>
  );
}
