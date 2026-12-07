/**
 * Install method of an item with a plain sentence of how SetupVibe installs
 * it (spec 0042, FR-003). The method is the first word the API reports
 * ("mise node" → mise); the sentence is `method.<id>` of shared/tui/i18n.ts,
 * the same the TUI shows. An unknown method keeps only its name.
 */
import { useI18n } from "../../lib/i18n.tsx";
import { methodOf } from "./model.ts";

export function MethodNote({ method }: { method: string }) {
  const { t } = useI18n();
  const key = `method.${methodOf(method)}`;
  const sentence = t(key);
  return (
    <span className="flex flex-col gap-0.5">
      <span className="font-mono text-sm">{method}</span>
      {sentence !== key ? <span className="text-sm text-ink-2">{sentence}</span> : null}
    </span>
  );
}
