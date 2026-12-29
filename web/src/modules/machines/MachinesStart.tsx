/**
 * The guided start of an empty machine list (spec 0122, FR-010, AC-009).
 *
 * On the whole width: what the list is for, what to have at hand (address,
 * user, key or password), the two ways in (add by hand, pasting the ssh of
 * the provider, or import) and the five sources right there, each with when
 * to use it. No grid is drawn while there is no machine.
 */
import { ArrowRight, Download, KeyRound, MapPin, Plus, Server, UserRound } from "lucide-react";
import { Link } from "wouter";
import { enter } from "../../components/shell/PageHeader.tsx";
import { Button } from "../../components/ui/button.tsx";
import { InlineCode } from "../../components/ui/inline-code.tsx";
import { HeaderIcon, PANEL_TITLE } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { IMPORT_SOURCES } from "./model.ts";
import { SOURCE_ICON } from "./MachinesImportPage.tsx";
import "./messages.ts";

const HAVE = [
  ["address", MapPin],
  ["user", UserRound],
  ["key", KeyRound],
] as const;

export function MachinesStart() {
  const { t } = useI18n();
  return (
    <section aria-labelledby="sv-mach-start" style={enter(1)} className="enter-rise flex flex-col gap-6 rounded-lg border border-rule bg-raised p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2.5">
          <HeaderIcon icon={Server} />
          <h2 id="sv-mach-start" className={PANEL_TITLE}>
            {t("mach.start.title")}
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-ink-2">{t("mach.start.lead")}</p>
      </div>

      <div className="grid grid-cols-1 gap-gutter lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="flex flex-col gap-3 rounded-md bg-well p-4">
          <p className="text-sm font-semibold text-ink">{t("mach.start.haveTitle")}</p>
          <ul className="flex flex-col gap-2.5">
            {HAVE.map(([key, Icon]) => (
              <li key={key} className="flex items-start gap-2 text-sm text-ink">
                <Icon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
                <span>{t(`mach.help.start.${key}`)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col justify-between gap-3 rounded-md border border-rule p-4">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-ink">{t("mach.start.manual")}</p>
              <p className="text-sm text-ink-2">{t("mach.start.manualBody")}</p>
            </div>
            <div>
              <Button variant="primary" asChild>
                <Link href="/machines/new">
                  <Plus size={16} aria-hidden="true" />
                  {t("mach.start.manual")}
                </Link>
              </Button>
            </div>
          </div>
          <div className="flex flex-col justify-between gap-3 rounded-md border border-rule p-4">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-ink">{t("mach.start.import")}</p>
              <p className="text-sm text-ink-2">{t("mach.start.importBody")}</p>
            </div>
            <div>
              <Button variant="outline" asChild>
                <Link href="/machines/import">
                  <Download size={16} aria-hidden="true" />
                  {t("mach.start.import")}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-rule pt-4">
        <p className="text-xs font-semibold tracking-wide text-ink-2 uppercase">{t("mach.start.sources")}</p>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {IMPORT_SOURCES.map((source) => {
            const Icon = SOURCE_ICON[source];
            return (
              <li key={source}>
                <Link href={`/machines/import/${source}`} className="group flex h-full flex-col gap-1.5 rounded-md border border-rule p-3 transition-colors duration-(--dur-micro) hover:border-rule-strong hover:bg-well focus-visible:outline-2 focus-visible:outline-focus">
                  <span className="flex items-center gap-2 text-sm font-medium text-ink">
                    <Icon size={16} aria-hidden="true" className="shrink-0 text-muted" />
                    {t(`mach.import.src.${source}`)}
                    <ArrowRight size={14} aria-hidden="true" className="ml-auto text-muted transition-transform duration-(--dur-micro) group-hover:translate-x-0.5 motion-reduce:transform-none" />
                  </span>
                  <span className="text-xs leading-relaxed text-ink-2">
                    <InlineCode text={t(`mach.src.${source}.when`)} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
