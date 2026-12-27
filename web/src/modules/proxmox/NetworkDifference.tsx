/** The difference between the network in use and the saved one (spec 0099), as Proxmox writes it: a box that scrolls and that the keyboard reaches. */
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";

const tone = (line: string) => (/^(?:---|\+\+\+|@@)/.test(line) ? "text-ink-2" : line.startsWith("+") ? "text-ok" : line.startsWith("-") ? "text-error" : undefined);

export function NetworkDifference({ node, text }: { node: string; text: string }) {
  const { t } = useI18n();
  return (
    <div role="region" aria-label={t("pve.nw.diff", { node })} tabIndex={0} className="max-h-56 overflow-auto rounded-md border border-rule bg-paper px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      <pre className="w-max font-mono text-xs leading-5">
        {text.trimEnd().split("\n").map((line, index) => (
          <span key={index} className={cn("block", tone(line))}>
            {`${line}\n`}
          </span>
        ))}
      </pre>
    </div>
  );
}
