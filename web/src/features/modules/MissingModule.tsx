/**
 * Answer to the address of a module this edition does not have (spec 0034,
 * FR-010): `/qemu` on an edition other than Omarchy, for instance. It says
 * so and offers the way back; nothing of the module is asked of the service.
 */
import type { ComponentType } from "react";
import { ArrowLeft, Unplug } from "lucide-react";
import { Link } from "wouter";
import { useApp } from "../../app/state.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { EmptyState } from "../../components/state/EmptyState.tsx";
import { buttonVariants } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";

/** Renders the page only when the edition has the module. */
export function ofEdition(id: string, Page: ComponentType): ComponentType {
  return function Gate() {
    const { t } = useI18n();
    const { modules, system } = useApp();
    if (!system) {
      return (
        <div aria-busy="true" className="flex flex-col gap-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-24" />
        </div>
      );
    }
    if (modules.some((module) => module.id === id)) return <Page />;
    return (
      <>
        <PageHeader title={t("module.missing")} />
        <EmptyState
          icon={Unplug}
          title={t("module.missing")}
          reason={t("module.missingBody", { edition: system.edition })}
          action={
            <Link href="/" className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("module.backPanel")}
            </Link>
          }
        />
      </>
    );
  };
}
