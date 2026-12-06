/**
 * The next step of the machine, the same sentence the TUI Home shows, as one
 * link to the module that resolves it (spec 0033, FR-009).
 */
import { ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { useI18n } from "../../lib/i18n.tsx";
import type { NextStep } from "../../lib/types.ts";

/** A command named in the sentence (`setupvibe init`, `setupvibe migrate --dry-run`) is set in the mono face. */
function withCommands(text: string) {
  return text.split(/(setupvibe(?: --?[a-z][a-z0-9-]*| (?:init|migrate|update|install|doctor)\b)+)/).map((part, index) =>
    index % 2 ? (
      <code key={index} className="font-mono text-[0.9375em]">
        {part}
      </code>
    ) : (
      part
    ),
  );
}

export function NextStepBanner({ next, route }: { next: NextStep; route: string }) {
  const { t } = useI18n();
  return (
    <Link href={route} data-hit className="group flex items-center gap-3 rounded-md border border-rule bg-paper-2 px-4 py-3 no-underline transition-colors duration-(--dur-micro) hover:bg-paper-3">
      <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-3">
        <span className="text-sm text-ink-2">{t("overview.next")}</span>
        <span className="font-medium text-ink">{withCommands(t(next.key))}</span>
      </span>
      <ChevronRight size={18} aria-hidden="true" className="text-accent" />
    </Link>
  );
}
