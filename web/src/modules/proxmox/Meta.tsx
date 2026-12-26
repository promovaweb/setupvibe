/**
 * Facts of one thing side by side (server, node, cores, uptime), each in its
 * own piece with a gap between them and no separator glyph (spec 0090,
 * Hallmark gate 63). The pieces wrap whole on a narrow screen.
 */
import type { ReactNode } from "react";
import { cn } from "../../lib/cn.ts";

export function Meta({ items, className }: { items: ReadonlyArray<ReactNode | null | undefined | false>; className?: string }) {
  const shown = items.filter((item) => item !== null && item !== undefined && item !== false && item !== "");
  return (
    <span data-meta="" className={cn("flex min-w-0 flex-wrap gap-x-3 gap-y-0.5", className)}>
      {shown.map((item, index) => (
        <span key={index} className="min-w-0 break-words">{item}</span>
      ))}
    </span>
  );
}
