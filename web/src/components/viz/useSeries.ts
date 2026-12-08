/**
 * Keeps the last readings a page received, for its live line (spec 0044,
 * FR-004). A point enters when a new reading object arrives, so the series
 * holds exactly what the service sent while the page was open: it starts
 * empty and nothing is filled in. The readings live in the memory of the
 * page and are gone when it closes; the long history comes from the API.
 */
import { useEffect, useState } from "react";

export function useSeries<T>(reading: T | undefined, pick: (reading: T) => number | undefined, size = 60): number[] {
  const [series, setSeries] = useState<number[]>([]);
  useEffect(() => {
    if (reading === undefined || reading === null) return;
    const value = pick(reading);
    if (value === undefined || !Number.isFinite(value)) return;
    setSeries((current) => [...current, value].slice(-size));
    // `pick` reads the reading and nothing else: a new reading is the only reason to add a point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reading]);
  return series;
}
