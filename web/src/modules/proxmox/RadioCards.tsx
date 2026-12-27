/**
 * One choice among a few, each with its name and what it does (spec 0092):
 * the radio cards of the backup mode. The whole card is the label. A long list
 * scrolls inside its own box, and an option may be shown without being offered
 * (the templates of the catalog, spec 0095).
 */
import { useId, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";

interface RadioCardsProps<T extends string> {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: ReactNode; help: ReactNode; disabled?: boolean }>;
  /** Under the cards, tied to the group; the error takes the place of the help. */
  help?: string;
  error?: string;
  onChange(value: T): void;
  /** Name of the radios, for the focus of a refused form. */
  name?: string;
  /** The options scroll in a box of limited height. */
  scroll?: boolean;
  /** Two cards side by side from 40rem, for a longer list of short options. */
  pairs?: boolean;
}

export function RadioCards<T extends string>({ label, value, options, help, error, onChange, name: given, scroll, pairs }: RadioCardsProps<T>) {
  const id = useId();
  const name = given ?? id;
  const said = error ?? help;
  return (
    <fieldset role="radiogroup" aria-label={label} aria-describedby={said ? `${id}-said` : undefined} aria-invalid={error ? true : undefined} className="flex flex-col gap-2 pb-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <div className={cn(pairs ? "grid gap-2 sm:grid-cols-2" : "flex flex-col gap-2", scroll && "-m-1 max-h-80 overflow-y-auto p-1")}>
        {options.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-start gap-2.5 rounded-md border border-rule-strong px-3 py-2 text-sm transition-colors duration-(--dur-micro) hover:bg-well has-disabled:cursor-not-allowed has-disabled:border-rule has-disabled:bg-well has-checked:border-accent-fill has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
          >
            <input type="radio" name={name} value={option.value} checked={value === option.value} disabled={option.disabled} onChange={() => onChange(option.value)} className="mt-1 size-4 min-h-0! shrink-0 appearance-none rounded-full border border-rule-strong bg-paper checked:border-5 checked:border-accent-fill focus-visible:outline-none" />
            <span className="flex min-w-0 flex-col">
              <span className="font-medium wrap-anywhere">{option.label}</span>
              <span className="text-ink-2">{option.help}</span>
            </span>
          </label>
        ))}
      </div>
      {said ? (
        <p id={`${id}-said`} className={cn("text-sm", error ? "text-error" : "text-ink-2")}>
          {said}
        </p>
      ) : null}
    </fieldset>
  );
}
