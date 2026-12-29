/**
 * The guide beside the machine form (spec 0122, FR-005, FR-007, AC-006 to
 * AC-008, AC-013).
 *
 * It follows the field in focus: what it is, where to find it, an example
 * and the common mistake; without a focus it shows how to add a machine, so
 * it is never empty. Under that, the `ssh` line of the filled fields with
 * Copiar, for the person to test in a terminal before saving, and what
 * happens on save. The help of the field sits in an `aria-live` region, so a
 * screen reader hears it change with the focus.
 *
 * `FieldHelp` is the same help of one field, shown right under the field on
 * a phone, where the guide is not beside the form.
 */
import { CircleHelp, ListChecks, SquareTerminal } from "lucide-react";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { InlineCode } from "../../components/ui/inline-code.tsx";
import { HeaderIcon, PANEL_TITLE } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import "./messages.ts";

export const GUIDE_FIELDS = ["paste", "name", "tags", "address", "port", "user", "key"] as const;
export type GuideField = (typeof GUIDE_FIELDS)[number];

const LABEL: Record<GuideField, string> = {
  paste: "mach.form.paste",
  name: "mach.form.name",
  tags: "mach.form.tags",
  address: "mach.form.address",
  port: "mach.form.port",
  user: "mach.form.user",
  key: "mach.form.key",
};

/** What it is, where to find it, an example and the common mistake of one field. */
export function FieldHelp({ field, className, titled = true }: { field: GuideField; className?: string; titled?: boolean }) {
  const { t } = useI18n();
  const rows = [
    ["what", "mach.guide.what"],
    ["where", "mach.guide.where"],
    ["example", "mach.guide.example"],
    ["mistake", "mach.guide.mistake"],
  ] as const;
  return (
    <div data-field-help={field} className={cn("flex flex-col gap-2", className)}>
      {titled ? <p className="text-sm font-semibold text-ink">{t(LABEL[field])}</p> : null}
      <dl className="grid grid-cols-1 gap-2 text-sm">
        {rows.map(([part, label]) => (
          <div key={part} className="flex flex-col gap-0.5">
            <dt className="text-xs font-medium text-ink-2">{t(label)}</dt>
            <dd className={cn("leading-relaxed text-ink", part === "example" && "font-mono text-xs")}>{t(`mach.guide.field.${field}.${part}`)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The ssh line to test and what saving does; on a phone it sits right before the Save button. */
export function GuideAfter({ command, mode, className }: { command: string; mode: "new" | "edit"; className?: string }) {
  const { t } = useI18n();
  const steps = mode === "new" ? ["mach.guide.after.1", "mach.help.guide.after.2", "mach.guide.after.3", "mach.guide.after.4"] : ["mach.guide.after.1", "mach.help.guide.after.2", "mach.guide.afterEdit.3", "mach.guide.afterEdit.4"];
  return (
    <div className={cn("flex flex-col gap-5", className)}>
      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <SquareTerminal size={16} aria-hidden="true" className="text-muted" />
          {t("mach.guide.test")}
        </p>
        {command ? (
          <>
            <p className="text-sm text-ink-2">{t("mach.guide.testBody")}</p>
            <CopyCommand command={command} label={t("mach.guide.test")} />
          </>
        ) : (
          <p className="text-sm text-ink-2">{t("mach.guide.testEmpty")}</p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <ListChecks size={16} aria-hidden="true" className="text-muted" />
          {t("mach.guide.afterTitle")}
        </p>
        <ol className="flex flex-col gap-1.5 text-sm text-ink-2">
          {steps.map((key, index) => (
            <li key={key} className="flex gap-2">
              <span aria-hidden="true" className="num flex size-5 shrink-0 items-center justify-center rounded-full border border-rule text-xs text-ink">
                {index + 1}
              </span>
              <span>{t(key)}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export interface MachineGuideProps {
  /** The field in focus; without one the guide shows the overview. */
  field: GuideField | null;
  /** The ssh line of the filled fields; empty while there is no address. */
  command: string;
  mode: "new" | "edit";
  className?: string;
}

export function MachineGuide({ field, command, mode, className }: MachineGuideProps) {
  const { t } = useI18n();
  return (
    <aside aria-labelledby="sv-mach-guide" className={cn("flex flex-col rounded-lg border border-rule bg-raised", className)}>
      <div className="flex items-center gap-2.5 px-4 pt-4">
        <HeaderIcon icon={CircleHelp} />
        <h2 id="sv-mach-guide" className={PANEL_TITLE}>
          {t("mach.guide.title")}
        </h2>
      </div>
      <div className="flex flex-col gap-4 p-4">
        <div aria-live="polite" className="rounded-md bg-well p-3">
          {field ? (
            <FieldHelp key={field} field={field} className="enter-rise" />
          ) : (
            <div key="overview" className="enter-rise flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-ink">{t("mach.guide.overview")}</p>
                <p className="text-sm leading-relaxed text-ink-2">{t("mach.guide.overviewBody")}</p>
              </div>
              <div className="flex flex-col gap-1 border-t border-rule pt-2.5">
                <p className="text-xs font-semibold tracking-wide text-ink-2 uppercase">{t("mach.guide.whereTitle")}</p>
                <ul className="flex flex-col gap-1 text-sm text-ink-2">
                  {(["panel", "email", "sshConfig"] as const).map((item) => (
                    <li key={item} className="leading-relaxed">
                      <InlineCode text={t(`mach.guide.where.${item}`)} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
        <GuideAfter command={command} mode={mode} />
      </div>
    </aside>
  );
}
