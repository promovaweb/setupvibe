/**
 * State of the movement on the entry screens (spec 0041, FR-005).
 *
 * The loops of the brand panel (pulses of the map, signal line, band of
 * light, cursor) run only while nothing asks them to stop: they pause when
 * the person presses the pause button, when the tab is hidden and, for good,
 * when the system asks for reduced motion. The hook gives the two
 * attributes the screen root carries, `data-motion` (`full` or `reduced`)
 * and `data-loops` (`running` or `paused`), which the rules of
 * styles/app.css read, and the pause toggle. It listens to the media query
 * and to `visibilitychange` and lets both go when the screen leaves.
 */
import { useEffect, useState } from "react";

const REDUCE = "(prefers-reduced-motion: reduce)";

function reducedNow(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.(REDUCE).matches);
}

export interface Loops {
  motion: "full" | "reduced";
  loops: "running" | "paused";
  /** True while the person keeps the loops paused. */
  paused: boolean;
  toggle(): void;
}

export function useLoops(): Loops {
  const [reduced, setReduced] = useState(reducedNow);
  const [hidden, setHidden] = useState(() => typeof document !== "undefined" && document.hidden);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const query = window.matchMedia?.(REDUCE);
    const onMedia = () => setReduced(Boolean(query?.matches));
    const onVisibility = () => setHidden(document.hidden);
    query?.addEventListener?.("change", onMedia);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      query?.removeEventListener?.("change", onMedia);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return {
    motion: reduced ? "reduced" : "full",
    loops: reduced || hidden || paused ? "paused" : "running",
    paused,
    toggle: () => setPaused((current) => !current),
  };
}
