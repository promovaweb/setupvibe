/**
 * The last six hours the service kept of one metric, as a few points, to
 * open the line of a live indicator with (spec 0044, finish review): the line
 * then shows where the reading comes from, instead of the two or three
 * readings the page has just received. Nothing is filled in: without a
 * history the answer is an empty list and the line starts from the readings
 * of the page.
 */
import { useEffect, useState } from "react";
import { api } from "../../lib/api.ts";

const HOURS = 6;

/** `total` turns the amounts of the metric into a share from 0 to 100. */
export function usePast(metric: string | undefined, total?: number, size = 48): number[] {
  const [past, setPast] = useState<number[]>([]);
  useEffect(() => {
    if (!metric) return;
    let alive = true;
    const to = new Date();
    api
      .history(metric, new Date(to.getTime() - HOURS * 3600_000), to, 60)
      .then((answer) => {
        if (!alive) return;
        const values = answer.points.map((point) => (total ? (point.avg / total) * 100 : point.avg));
        // One point in every few, so the line stays light.
        const stride = Math.max(1, Math.ceil(values.length / size));
        setPast(values.filter((_, index) => index % stride === 0));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [metric, total, size]);
  return past;
}

/** The line of an indicator: the history ending at the reading of now, or the readings of the page while there is no history. */
export const lineOf = (past: readonly number[], live: readonly number[]): number[] => (past.length > 1 && live.length ? [...past, live.at(-1)!] : [...live]);
