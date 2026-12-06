/**
 * Screen of a module whose web version belongs to spec 0034. It keeps the
 * route, the title and the description of the module and says, without
 * pretending, where the module is complete today: the terminal. Docker with
 * its access off explains why and points at the Settings.
 */
import { Link, useLocation } from "wouter";
import { itemForPath, navItems } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { buttonVariants } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";

export function ModulePage() {
  const { t } = useI18n();
  const { modules, session, system } = useApp();
  const [path] = useLocation();
  const item = itemForPath(navItems(modules, session?.dockerEnabled ?? false), path);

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
        <Link href="/" className={buttonVariants({ className: "self-start" })}>
          {t("module.backHome")}
        </Link>
      </>
    );
  }
  const dockerOff = item.id === "docker" && item.disabled;
  return (
    <>
      <PageHeader title={t(item.labelKey)} description={item.subKey ? t(item.subKey) : undefined} />
      <div className="flex max-w-prose flex-col items-start gap-3 border-t border-rule pt-6">
        <p className="font-medium">{t(dockerOff ? "module.dockerOff" : "module.pending")}</p>
        {dockerOff ? (
          <>
            <p className="text-ink-2">{t("module.dockerOffHint")}</p>
            <Link href="/settings#acessos" className={buttonVariants({})}>
              {t("module.openSettings")}
            </Link>
          </>
        ) : (
          <p className="text-ink-2">
            {t("module.pendingHint")}{" "}
            <code className="font-mono text-sm text-ink">setupvibe tui --tab {item.id}</code>
          </p>
        )}
      </div>
    </>
  );
}
