/**
 * Network check of Tailscale (spec 0034, FR-007): reads
 * `GET /api/v1/tailscale/netcheck` when asked and shows each reading as yes
 * or no, the nearest relay and the latency per relay.
 */
import { Radar } from "lucide-react";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { NetcheckResult } from "../../lib/types.ts";

/** Each reading and whether "yes" is the good answer. */
const READINGS: ReadonlyArray<{ key: keyof NetcheckResult; label: string; good: boolean }> = [
  { key: "udp", label: "UDP", good: true },
  { key: "ipv4", label: "IPv4", good: true },
  { key: "ipv6", label: "IPv6", good: true },
  { key: "upnp", label: "UPnP", good: true },
  { key: "pmp", label: "NAT-PMP", good: true },
  { key: "pcp", label: "PCP", good: true },
  { key: "hardNat", label: "ts.c.hardNat", good: false },
  { key: "captivePortal", label: "ts.c.captive", good: false },
];

export function NetcheckPanel({ turn }: { turn: number }) {
  const { t } = useI18n();
  const data = useResource(api.netcheck, [turn]);
  const result = data.data;
  return (
    <Panel aria-labelledby="sv-ts-netcheck" aria-busy={data.loading} className="row-in">
      <PanelHeader id="sv-ts-netcheck" title={t("ts.netcheckTitle")} icon={Radar} />
      <div className="p-4">
        {data.loading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        ) : data.failed || !result ? (
          <ErrorNote message={t("ts.netcheckError")} retryLabel={t("app.retry")} onRetry={data.reload} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <dl className="grid grid-cols-[max-content_1fr] items-center gap-x-6 gap-y-2 self-start">
              {READINGS.map((reading) => {
                const yes = result[reading.key] === true;
                return (
                  <div key={reading.key} className="contents">
                    <dt className="text-ink-2">{reading.label.startsWith("ts.") ? t(reading.label) : reading.label}</dt>
                    <dd>
                      <StatusBadge tone={yes === reading.good ? "ok" : reading.good ? "off" : "warn"}>{t(yes ? "ts.yes" : "ts.no")}</StatusBadge>
                    </dd>
                  </div>
                );
              })}
            </dl>
            <div className="flex flex-col gap-2">
              {result.preferred ? (
                <p>
                  <span className="text-ink-2">{t("ts.c.nearest")}</span> {result.preferred}
                </p>
              ) : null}
              {/* The latency of each relay region as a bar over the slowest one: the same numbers, compared. */}
              <div className="flex flex-col gap-3">
                {result.latencies.map((entry) => (
                  <MeterRow key={entry.region} bare tone="accent" label={entry.region} value={`${Math.round(entry.ms)} ms`} percent={(entry.ms / Math.max(1, ...result.latencies.map((item) => item.ms))) * 100} />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
