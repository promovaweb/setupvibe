/**
 * A state shown as symbol, colour and word together (spec 0034, FR-002), so
 * it reads without colour. `tone` picks the symbol and the colour; the word
 * is the text of the module.
 */
import type { ReactNode } from "react";
import { StateBadge } from "../ui/misc.tsx";

export type Tone = "ok" | "warn" | "error" | "off";

export function StatusBadge({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <StateBadge state={tone} className={className}>
      {children}
    </StateBadge>
  );
}
