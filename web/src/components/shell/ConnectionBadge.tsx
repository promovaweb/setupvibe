/**
 * State of the live connection in the top bar: symbol, colour and word.
 * While connected the symbol is a dot that lets one soft ring go every few
 * seconds, the "live" sign of the panel (spec 0044, DEC-010); the ring
 * stops under reduced motion and the word stays. Announced politely, so a
 * drop is heard without stealing the focus.
 */
import { Loader, Unplug } from "lucide-react";
import { useI18n } from "../../lib/i18n.tsx";
import { useConnection } from "../../lib/live.ts";
import type { ConnectionStatus } from "../../lib/types.ts";

const LOOK: Record<Exclude<ConnectionStatus, "connected">, { icon: typeof Loader; tone: string }> = {
  connecting: { icon: Loader, tone: "text-ink-2" },
  reconnecting: { icon: Loader, tone: "text-warn" },
  disconnected: { icon: Unplug, tone: "text-error" },
  idle: { icon: Unplug, tone: "text-ink-2" },
};

export function ConnectionBadge() {
  const { t } = useI18n();
  const status = useConnection();
  if (status === "connected") {
    return (
      <span role="status" aria-live="polite" data-connection={status} className="inline-flex items-center gap-2 text-sm font-medium text-ink-2">
        <span aria-hidden="true" className="live-dot size-2 shrink-0 rounded-full bg-accent text-accent" />
        <span className="max-sm:sr-only">{t("conn.connected")}</span>
      </span>
    );
  }
  const { icon: Icon, tone } = LOOK[status];
  return (
    <span role="status" aria-live="polite" data-connection={status} className={`inline-flex items-center gap-1.5 text-sm font-medium ${tone}`}>
      <Icon size={16} aria-hidden="true" />
      <span className="max-sm:sr-only">{t(`conn.${status}`)}</span>
    </span>
  );
}
