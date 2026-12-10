/**
 * Icon of each category of the inventories (spec 0042, AC-010; centralized in
 * `web/src/lib/icons.ts` by spec 0071), from lucide-react, for the heading of
 * the item screen and inventory panels. Unknown categories fall back to the
 * `inventory` (`Package`) icon.
 */
import type { LucideIcon } from "lucide-react";
import { conceptIcon } from "../../lib/icons.ts";

const CATEGORY_CONCEPT: Record<string, string> = {
  system: "system",
  languages: "languages",
  terminal: "catTerminal",
  shell: "shell",
  devops: "devops",
  network: "network",
  ai: "ai",
  security: "security",
  remote: "remote",
};

export const categoryIcon = (id: string | undefined): LucideIcon => {
  const key = id ? CATEGORY_CONCEPT[id] : undefined;
  return key ? conceptIcon(key) : conceptIcon("inventory");
};
