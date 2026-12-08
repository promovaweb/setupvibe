/** The text of a finding of `doctor`, shared by the Doctor screen and the bento of the Painel (spec 0046). */
import { useI18n } from "../../lib/i18n.tsx";
import type { Finding } from "../../lib/types.ts";

/** The text of a finding in the chosen language, or the one the command wrote. */
export function useFindingText() {
  const { t } = useI18n();
  return (finding: Finding, part: "text" | "fix") => {
    const base = finding.id.replace(/-\d+$/, "");
    for (const key of part === "fix" ? [`finding.${finding.id}.fix`, `finding.${base}.fix`] : [`finding.${finding.id}.${finding.level}`, `finding.${base}.${finding.level}`]) {
      const translated = t(key, finding.params);
      if (translated !== key) return translated;
    }
    return part === "fix" ? (finding.fix ?? "") : finding.text;
  };
}
