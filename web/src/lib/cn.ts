/** Class name merge of the shadcn/ui primitives: clsx, then Tailwind conflict resolution. */
import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * The project sizes of the scale (`--text-figure`, `--text-code`) are font
 * sizes: without them tailwind-merge reads `text-figure` and `text-error` as
 * one colour group and drops the size (spec 0047, finish review).
 */
const twMerge = extendTailwindMerge({ extend: { theme: { text: ["figure", "code"] } } });

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
