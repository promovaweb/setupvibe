/**
 * A command shown for the terminal, with the button that copies it. The web
 * never runs what it shows here: this is how a terminal-only action (a
 * console, a fix that needs a choice) is handed to the person.
 */
import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { Button } from "./button.tsx";

export function CopyCommand({ command, label, className }: { command: string; label?: string; className?: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className={cn("flex items-start gap-2", className)}>
      <code aria-label={label} className="min-w-0 flex-1 rounded-sm bg-paper-2 px-3 py-2 font-mono text-sm break-words text-ink">
        {command}
      </code>
      {/* The button answers in place: the check pops in and the word says it is done, for two seconds. Its width is held, so the command beside it does not move. */}
      <Button data-copied={copied ? "true" : undefined} onClick={() => void copy()} className={cn("min-w-26", copied && "border-ok text-ok")}>
        {copied ? <Check size={16} strokeWidth={2.5} aria-hidden="true" className="pin-pop" /> : <Copy size={16} aria-hidden="true" />}
        {t(copied ? "op.copiedShort" : "op.copy")}
      </Button>
      <span aria-live="polite" className="sr-only">
        {copied ? t("op.copied") : ""}
      </span>
    </div>
  );
}
