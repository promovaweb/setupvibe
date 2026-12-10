/**
 * The next step of the machine, the same sentence the TUI Home shows, as one
 * link to the module that resolves it (spec 0033, FR-009).
 */
import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { NextStep } from "../../lib/types.ts";

const NextStepIcon = conceptIcon("nextStep");

/** A command named in the sentence (`setupvibe init`, `setupvibe migrate --dry-run`) is set in the mono face. */
function withCommands(text: string) {
  return text.split(/(setupvibe(?: --?[a-z][a-z0-9-]*| (?:init|migrate|update|install|doctor)\b)+)/).map((part, index) =>
    index % 2 ? (
      <code key={index} className="font-mono text-code whitespace-nowrap">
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
    <Link href={route} data-hit className="group flex items-center gap-3 rounded-lg border border-rule bg-raised p-4 text-ink no-underline transition-colors duration-(--dur-micro) hover:border-accent active:bg-well">
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-md bg-accent-fill text-accent-ink">
        <NextStepIcon size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm text-ink-2">{t("overview.next")}</span>
        <span className="font-display font-bold">{withCommands(t(next.key))}</span>
      </span>
      <ArrowRight size={18} aria-hidden="true" className="shrink-0 text-ink-2 transition-transform duration-(--dur-short) ease-out group-hover:translate-x-1" />
    </Link>
  );
}
