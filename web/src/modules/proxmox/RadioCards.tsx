/**
 * One choice among a few, each with its name and what it does (spec 0092):
 * the radio cards of the backup mode. The whole card is the label.
 */
import { useId } from "react";

interface RadioCardsProps<T extends string> {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string; help: string }>;
  onChange(value: T): void;
}

export function RadioCards<T extends string>({ label, value, options, onChange }: RadioCardsProps<T>) {
  const name = useId();
  return (
    <fieldset role="radiogroup" aria-label={label} className="flex flex-col gap-2 pb-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className="flex cursor-pointer items-start gap-2.5 rounded-md border border-rule-strong px-3 py-2 text-sm transition-colors duration-(--dur-micro) hover:bg-well has-checked:border-accent-fill has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
        >
          <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="mt-1 size-4 min-h-0! shrink-0 appearance-none rounded-full border border-rule-strong bg-paper checked:border-5 checked:border-accent-fill focus-visible:outline-none" />
          <span className="flex min-w-0 flex-col">
            <span className="font-medium">{option.label}</span>
            <span className="text-ink-2">{option.help}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
