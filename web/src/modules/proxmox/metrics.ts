/**
 * The history of use of Proxmox in the web (spec 0107): the period and the
 * kind of value that stay in the address, how many points a chart asks for and
 * what a failure, a warning and a forecast say. The sentences of the service
 * come in English: the known ones are said in the language of the page, and
 * another one stays as it came.
 */
import { addWebMessages } from "../../i18n/web-messages.ts";
import type { api } from "../../lib/api.ts";
import type { ProxmoxConsolidation, ProxmoxStorageForecast, ProxmoxTimeframe } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { metricsMessages } from "./metrics-messages.ts";
import { failureKey, failureKind } from "./model.ts";
import type { Translate } from "./network.ts";

addWebMessages(metricsMessages);

/** The one read of every chart; the mockup and the stories give their own. */
export type ReadMetrics = typeof api.proxmoxMetrics;

export const TIMEFRAMES = ["hour", "day", "week", "month", "year"] as const satisfies readonly ProxmoxTimeframe[];

/** The period and the kind of value of the address; a value it does not know is the usual one. */
export function useHistoryChoice() {
  const url = useUrlState();
  const timeframe: ProxmoxTimeframe = TIMEFRAMES.find((name) => name === url.get("period")) ?? "day";
  const cf: ProxmoxConsolidation = url.get("value") === "max" ? "max" : "average";
  return {
    timeframe,
    cf,
    setTimeframe: (next: ProxmoxTimeframe) => url.set({ period: next === "day" ? null : next }, { replace: true }),
    setCf: (next: ProxmoxConsolidation) => url.set({ value: next === "max" ? "max" : null }, { replace: true }),
  };
}

const POINTS_MIN = 30;
const POINTS_MAX = 240;
/** One point for each 6 pixels, in steps of 30: a small change of width reads nothing again. */
export const pointsFor = (width: number) => Math.max(POINTS_MIN, Math.min(POINTS_MAX, Math.floor(width / 6 / 30) * 30));

/** What a target needs to be read, for the hint of a token without it. */
export interface MetricNeed {
  need: string;
  path: string;
  /** Node that may not answer; without it, the read is of the whole server. */
  node?: string;
}
export function metricFailure(cause: unknown, { need, path, node }: MetricNeed, t: Translate): { message: string; hint?: string } {
  const kind = failureKind(cause);
  if (kind === "forbidden") return { message: t("pve.mt.forbidden"), hint: t("pve.mt.forbiddenFix", { need, path }) };
  // The words of the page of a node are only there: these charts are also on the guest and on the storages.
  if (node && (kind === "unreachable" || kind === "timeout")) return { message: t("pve.mt.noAnswer", { name: node }), hint: t("pve.mt.noAnswerFix") };
  const key = failureKey(kind);
  return key === "pve.err.other" ? { message: t("pve.mt.failed") } : { message: t(key), hint: t(`${key}.fix`) };
}

/** A sentence of the service in the language of the page. */
export function metricWarning(text: string, t: Translate): string {
  const leftOut = text.match(/^(\d+) guests? left out: no data/);
  if (leftOut) return leftOut[1] === "1" ? t("pve.mt.leftOutOne") : t("pve.mt.leftOut", { n: leftOut[1]! });
  const capped = text.match(/^Only the first (\d+) of (\d+) guests/);
  if (capped) return t("pve.mt.capped", { n: capped[1]!, total: capped[2]! });
  const silent = text.match(/^The guests of (.+) were not read:/);
  if (silent) return t("pve.mt.silent", { names: silent[1]! });
  const unread = text.match(/^Left out, because it is not active or does not tell its use: (.+)\.$/);
  if (unread) return t("pve.mt.unread", { names: unread[1]! });
  const offline = text.match(/^Offline, not read: (.+)\.$/);
  if (offline) return t("pve.mt.offline", { names: offline[1]! });
  return text;
}

export type ForecastTone = "calm" | "warn" | "error" | "off";
export interface ForecastText {
  tone: ForecastTone;
  text: string;
  /** Has a date behind it, so it says that it is an estimate. */
  estimate: boolean;
}
/** Under a week it is an error and under 30 days a warning; the states without a date have no number. */
export function forecastText({ state, reached, overTenYears, daysLeft }: ProxmoxStorageForecast, t: Translate): ForecastText {
  if (reached) return { tone: "error", text: t("pve.mt.fc.full"), estimate: false };
  if (state !== "filling") return { tone: "off", text: t(`pve.mt.fc.${state}`), estimate: false };
  if (daysLeft === null) return overTenYears ? { tone: "calm", text: t("pve.mt.fc.years"), estimate: true } : { tone: "off", text: t("pve.mt.fc.insufficient"), estimate: false };
  const days = Math.floor(daysLeft);
  return { tone: daysLeft < 7 ? "error" : daysLeft < 30 ? "warn" : "calm", text: days < 1 ? t("pve.mt.fc.today") : days === 1 ? t("pve.mt.fc.day") : t("pve.mt.fc.days", { n: days }), estimate: true };
}
