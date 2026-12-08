/**
 * InlineCode (spec 0043, FR-004): a text with commands between backticks,
 * as the inventory descriptions are written ("Responde a senha do SSH para
 * o `setupvibe ssh copy-id`"), shown with each pair of backticks as a
 * `<code>` in the mono face and without the backticks. A backtick without a
 * pair stays as text. `Code` is the same treatment for a command the caller
 * already isolated (the help line of the SetupForm).
 */
import type { ReactNode } from "react";

/** Classes of a command inside running text: the mono face, a little smaller, in the ink of the text. */
export const CODE_CLASS = "font-mono text-[0.9375em] text-ink";

/** One command inside running text. */
export function Code({ children }: { children: ReactNode }) {
  return <code className={CODE_CLASS}>{children}</code>;
}

/** The text split at its backtick pairs: odd parts are code. */
export function inlineCodeParts(text: string): string[] {
  const parts = text.split("`");
  // An odd number of backticks leaves the last one without a pair: it goes back into the text.
  if (parts.length % 2 === 0) parts.splice(parts.length - 2, 2, `${parts[parts.length - 2]}\`${parts[parts.length - 1]}`);
  return parts;
}

export function InlineCode({ text }: { text: string }) {
  if (!text.includes("`")) return <>{text}</>;
  return (
    <>
      {inlineCodeParts(text).map((part, index) => (index % 2 ? <Code key={index}>{part}</Code> : part))}
    </>
  );
}
