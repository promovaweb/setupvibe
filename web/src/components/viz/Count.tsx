/**
 * A figure that counts up to its value (spec 0045, FR-008 and FR-009). On
 * the first frame it starts from zero and on every later change from the
 * value it shows, over the draw time of the tokens. The number is written in
 * tabular figures in a node that is never created again, so nothing around
 * it moves. Without motion the value is simply there.
 */
import { useLayoutEffect, useRef } from "react";
import { cn } from "../../lib/cn.ts";
import { motionOk, tween } from "../../lib/motion.ts";

interface CountProps {
  value: number;
  /** How the number is written, such as with a percent sign or a unit. */
  format(value: number): string;
  /** Starts from this number on the first frame; without it the first value is shown at once. */
  from?: number;
  className?: string;
}

export function Count({ value, format, from, className }: CountProps) {
  const node = useRef<HTMLSpanElement>(null);
  const shown = useRef(from ?? value);
  const write = useRef(format);
  write.current = format;
  useLayoutEffect(() => {
    const element = node.current;
    if (!element) return;
    const start = shown.current;
    if (start === value || !motionOk()) {
      shown.current = value;
      element.textContent = write.current(value);
      return;
    }
    element.textContent = write.current(start);
    return tween(start, value, (current) => {
      shown.current = current;
      element.textContent = write.current(current);
    });
  }, [value]);
  return (
    <span ref={node} data-count="" data-value={value} className={cn("num", className)}>
      {format(value)}
    </span>
  );
}
