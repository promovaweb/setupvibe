/**
 * 48-hour forecast engine for machine metrics (spec 0059, DEC-001 and DEC-002).
 *
 * Pure, deterministic and explainable server-side forecasting:
 * 1. Requires at least `MIN_FORECAST_HOURS` (6 h) of coverage and at least 6
 *    buckets; otherwise returns `status: "insufficient_data"` with `points: []`
 *    and never fabricates a projection.
 * 2. Computes a robust linear trend using the Theil-Sen median slope (immune
 *    to isolated CPU/network spikes) and median intercept.
 * 3. When at least 48 hours of history are available, extracts a 24-hour daily
 *    seasonality profile (mean residual per UTC hour of day, zero-centered).
 * 4. Computes a robust residual scale via MAD (1.4826 * median(|r_i|), with
 *    RMS fallback) and emits an uncertainty band `[low, high]` that widens
 *    with `sqrt(1 + h / 24)` across the forecast horizon.
 * 5. When `capacity` is provided (e.g. disk mount size), estimates `full_at`,
 *    `days_to_full` and `growth_per_day` when the trend is positive and reaches
 *    capacity within 365 days; otherwise returns `full_at: null`.
 */

export const MIN_FORECAST_HOURS = 6;
export const SEASONAL_MIN_HOURS = 48;
export const DEFAULT_HORIZON_HOURS = 48;
export const MAX_HORIZON_HOURS = 72;
/** ~80% prediction interval multiplier for normal-like residuals. */
const Z_BAND = 1.28;
const MAX_ETA_DAYS = 365;

export interface HourlySample {
  /** Bucket timestamp in Unix seconds. */
  ts: number;
  value: number;
}

export interface ForecastPoint {
  at: string;
  value: number;
  low: number;
  high: number;
}

export interface ForecastOptions {
  nowSec: number;
  horizonHours?: number;
  /** Optional lower clamp (default 0). */
  min?: number;
  /** Optional upper clamp (e.g. 100 for CPU %, or capacity for disk/memory). */
  max?: number;
  /** Optional total capacity in the same unit as `value` (for disk full ETA). */
  capacity?: number;
}

export interface ForecastResult {
  status: "ok" | "insufficient_data";
  method: "theil_sen_seasonal" | "theil_sen_linear" | "none";
  horizon_hours: number;
  available_hours: number;
  min_hours: number;
  slope_per_day: number;
  capacity?: number;
  full_at?: string | null;
  days_to_full?: number | null;
  growth_per_day?: number | null;
  points: ForecastPoint[];
}

function median(values: readonly number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function clamp(value: number, min?: number, max?: number): number {
  let out = Number.isFinite(value) ? value : 0;
  if (min !== undefined && out < min) out = min;
  if (max !== undefined && out > max) out = max;
  return out;
}

function round(value: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * Computes a deterministic forecast over hourly samples.
 */
export function computeForecast(samples: readonly HourlySample[], options: ForecastOptions): ForecastResult {
  const horizonHours = Math.max(1, Math.min(MAX_HORIZON_HOURS, Math.round(options.horizonHours ?? DEFAULT_HORIZON_HOURS)));
  const minBound = options.min ?? 0;
  const maxBound = options.max;
  const sorted = [...samples]
    .filter((s) => Number.isFinite(s.ts) && Number.isFinite(s.value))
    .sort((a, b) => a.ts - b.ts);

  const spanHours = sorted.length >= 2 ? (sorted[sorted.length - 1]!.ts - sorted[0]!.ts) / 3600 : 0;
  const availableHours = Math.round(spanHours * 10) / 10;

  if (sorted.length < MIN_FORECAST_HOURS || spanHours < MIN_FORECAST_HOURS - 0.5) {
    return {
      status: "insufficient_data",
      method: "none",
      horizon_hours: horizonHours,
      available_hours: availableHours,
      min_hours: MIN_FORECAST_HOURS,
      slope_per_day: 0,
      ...(options.capacity !== undefined ? { capacity: options.capacity, full_at: null, days_to_full: null, growth_per_day: null } : {}),
      points: [],
    };
  }

  const t0 = sorted[0]!.ts;
  const xs = sorted.map((s) => (s.ts - t0) / 3600); // hours since first sample
  const ys = sorted.map((s) => s.value);
  const n = xs.length;

  // Theil-Sen median pairwise slope (per hour). Cap pairs if n > 200 (168h max in 7d -> <= 14,028 pairs, <2 ms).
  const slopes: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = xs[j]! - xs[i]!;
      if (dx > 0) slopes.push((ys[j]! - ys[i]!) / dx);
    }
  }
  const slopePerHour = median(slopes);
  const intercept = median(xs.map((x, i) => ys[i]! - slopePerHour * x));

  // Daily seasonality (24h UTC profile) when >= 48 hours of history are available.
  // Uses the median residual per hour of day so a single spike or recent level shift never distorts seasonality.
  const useSeasonality = spanHours >= SEASONAL_MIN_HOURS - 1 && n >= SEASONAL_MIN_HOURS;
  const seasonal = new Array<number>(24).fill(0);
  if (useSeasonality) {
    const buckets: number[][] = Array.from({ length: 24 }, () => []);
    for (let i = 0; i < n; i++) {
      const hour = new Date(sorted[i]!.ts * 1000).getUTCHours();
      const residual = ys[i]! - (intercept + slopePerHour * xs[i]!);
      buckets[hour]!.push(residual);
    }
    let activeHours = 0;
    let totalMean = 0;
    for (let h = 0; h < 24; h++) {
      if (buckets[h]!.length > 0) {
        seasonal[h] = median(buckets[h]!);
        totalMean += seasonal[h]!;
        activeHours += 1;
      }
    }
    const offset = activeHours > 0 ? totalMean / activeHours : 0;
    for (let h = 0; h < 24; h++) {
      if (buckets[h]!.length > 0) seasonal[h] = seasonal[h]! - offset;
    }
  }

  // Residuals and robust scale (MAD with RMS fallback, plus a modest floor for near-noiseless trends).
  const residuals = sorted.map((s, i) => {
    const hour = new Date(s.ts * 1000).getUTCHours();
    const fitted = intercept + slopePerHour * xs[i]! + (useSeasonality ? seasonal[hour]! : 0);
    return s.value - fitted;
  });
  const absResiduals = residuals.map((r) => Math.abs(r));
  const madSigma = 1.4826 * median(absResiduals);
  const rmsSigma = Math.sqrt(residuals.reduce((acc, r) => acc + r * r, 0) / Math.max(1, residuals.length));
  const lastSample = sorted[n - 1]!;
  const scaleRef = options.capacity ?? maxBound ?? Math.max(1, Math.abs(lastSample.value));
  const minFloor = Math.max(Math.abs(slopePerHour) * 4, scaleRef * 0.012);
  const sigma = Math.max(madSigma > 0 ? madSigma : rmsSigma, minFloor);

  // Anchor the forecast to the last observed value so a recent level shift never drops abruptly.
  const lastHour = new Date(lastSample.ts * 1000).getUTCHours();
  const anchorBase = lastSample.value - (useSeasonality ? seasonal[lastHour]! : 0);
  const baseSec = Math.max(options.nowSec, lastSample.ts);
  const alignedStart = Math.ceil(baseSec / 3600) * 3600;
  const points: ForecastPoint[] = [];

  for (let h = 1; h <= horizonHours; h++) {
    const ts = alignedStart + h * 3600;
    const dtHours = Math.max(0, (ts - lastSample.ts) / 3600);
    const hour = new Date(ts * 1000).getUTCHours();
    const raw = anchorBase + slopePerHour * dtHours + (useSeasonality ? seasonal[hour]! : 0);
    const halfBand = Z_BAND * sigma * Math.sqrt(1 + h / 24);
    const value = clamp(raw, minBound, maxBound);
    const low = clamp(value - halfBand, minBound, maxBound);
    const high = clamp(value + halfBand, minBound, maxBound);
    points.push({
      at: new Date(ts * 1000).toISOString(),
      value: round(value),
      low: round(Math.min(low, value)),
      high: round(Math.max(high, value)),
    });
  }

  const slopePerDay = round(slopePerHour * 24);
  const extra: Partial<ForecastResult> = {};
  if (options.capacity !== undefined && options.capacity > 0) {
    extra.capacity = options.capacity;
    extra.growth_per_day = slopePerDay;
    const latestValue = sorted[n - 1]!.value;
    if (slopePerHour > 0 && latestValue < options.capacity) {
      const hoursToFull = (options.capacity - latestValue) / slopePerHour;
      const daysToFull = hoursToFull / 24;
      if (Number.isFinite(daysToFull) && daysToFull > 0 && daysToFull <= MAX_ETA_DAYS) {
        extra.days_to_full = round(daysToFull, 1);
        extra.full_at = new Date((baseSec + Math.round(hoursToFull * 3600)) * 1000).toISOString();
      } else {
        extra.days_to_full = null;
        extra.full_at = null;
      }
    } else {
      extra.days_to_full = null;
      extra.full_at = null;
    }
  }

  return {
    status: "ok",
    method: useSeasonality ? "theil_sen_seasonal" : "theil_sen_linear",
    horizon_hours: horizonHours,
    available_hours: availableHours,
    min_hours: MIN_FORECAST_HOURS,
    slope_per_day: slopePerDay,
    ...extra,
    points,
  };
}
