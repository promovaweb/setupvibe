/** The documentation of Ansible on the page (spec 0113): its texts, with the marks as the service reads them, and a block of code with its copy. */
import { Fragment, useEffect, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { Button } from "../../components/ui/button.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleDocPart } from "../../lib/types.ts";

export const TEXT_LINK = "rounded-sm font-medium text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** A page of another site: it opens in another tab and says so. */
export function OutLink({ href, children, className }: { href: string; children: string; className?: string }) {
  const { t } = useI18n();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn(TEXT_LINK, "wrap-anywhere", className)}>
      {children}
      <ExternalLink size={12} aria-hidden="true" className="ml-1 inline align-baseline" />
      <span className="sr-only">{` (${t("ans.md.newTab")})`}</span>
    </a>
  );
}

function Part({ part }: { part: AnsibleDocPart }) {
  switch (part.type) {
    case "text": return <>{part.text}</>;
    case "bold": return <strong className="font-semibold">{part.text}</strong>;
    case "italic": return <em>{part.text}</em>;
    case "link": return <OutLink href={part.url}>{part.text}</OutLink>;
    case "rule": return <br />;
    default: return <code className="font-mono text-code wrap-anywhere">{part.text}</code>;
  }
}
export function DocLine({ parts }: { parts: readonly AnsibleDocPart[] }) {
  return parts.map((part, index) => <Part key={index} part={part} />);
}
/** A long name, which breaks after a dot or an underscore and never inside a word. */
export function CodeName({ name }: { name: string }) {
  return name.split(/(?<=[._])/).map((part, index) => (
    <Fragment key={index}>
      {index ? <wbr /> : null}
      {part}
    </Fragment>
  ));
}
/** The paragraphs of a description. */
export function DocText({ text, className }: { text: readonly AnsibleDocPart[][]; className?: string }) {
  return (
    <div lang="en" className={cn("measure flex flex-col gap-2", className)}>
      {text.map((parts, index) => (
        <p key={index} className="wrap-anywhere">
          <DocLine parts={parts} />
        </p>
      ))}
    </div>
  );
}

/** Code of several lines, as it is written: it scrolls inside its own box, which the keyboard reaches. */
export function CodeBlock({ code, label }: { code: string; label: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Button className={cn("min-w-26 self-end", copied && "border-ok text-ok")} onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true), () => setCopied(false))}>
        {copied ? <Check size={16} strokeWidth={2.5} aria-hidden="true" className="pin-pop" /> : <Copy size={16} aria-hidden="true" />}
        {t(copied ? "op.copiedShort" : "op.copy")}
      </Button>
      <span aria-live="polite" className="sr-only">
        {copied ? t("op.copied") : ""}
      </span>
      <div role="region" aria-label={label} tabIndex={0} className="max-h-112 overflow-auto rounded-md border border-rule bg-paper px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <pre className="w-max font-mono text-xs leading-5">{code.trimEnd()}</pre>
      </div>
    </div>
  );
}
