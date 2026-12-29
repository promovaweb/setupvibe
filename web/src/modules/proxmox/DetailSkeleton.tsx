/** Loading state shared by the full-page details of Proxmox (spec 0111, Lote U3). */
import { Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";

export function DetailSkeleton() {
  const { t } = useI18n();
  return (
    <div role="status" aria-label={t("app.loading")} aria-busy="true" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
      <Skeleton className="h-5 w-40" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}
