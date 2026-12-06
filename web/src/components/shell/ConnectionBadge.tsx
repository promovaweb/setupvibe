/**
 * State of the live connection in the top bar: symbol, colour and word.
 * Announced politely, so a drop is heard without stealing the focus.
 */
import { Loader, Radio, Unplug } from "lucide-react";
import { useI18n } from "../../lib/i18n.tsx";
import { useConnection } from "../../lib/live.ts";
import type { ConnectionStatus } from "../../lib/types.ts";

const LOOK: Record<ConnectionStatus, { icon: typeof Radio; tone: string }> = {
  connected: { icon: Radio, tone: "text-ok" },
  connecting: { icon: Loader, tone: "text-ink-2" },
  reconnecting: { icon: Loader, tone: "text-warn" },
  disconnected: { icon: Unplug, tone: "text-error" },
  idle: { icon: Unplug, tone: "text-ink-2" },
};

export function ConnectionBadge() {
  const { t } = useI18n();
  const status = useConnection();
  const { icon: Icon, tone } = LOOK[status];
  return (
    <span role="status" aria-live="polite" className={`inline-flex items-center gap-1.5 text-sm font-medium ${tone}`}>
      <Icon size={16} aria-hidden="true" />
      <span className="max-sm:sr-only">{t(`conn.${status}`)}</span>
    </span>
  );
}
