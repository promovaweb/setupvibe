/** The state of a level of the firewall of Proxmox (spec 0102, T029): the choice of the level, whether it is on, its policies and whether the management is covered, its options, and its log, which is read only when asked. */
import { useState } from "react";
import { CircleAlert, FileText, Pencil, RefreshCw } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxFirewallReads } from "../../lib/types.ts";
import { Action } from "./FirewallParts.tsx";
import { FILTERS, queryOf, reasonText, scopeId, scopeName, type FirewallPlaces, type FirewallScope, type LevelState, type ReadFirewall } from "./firewall.ts";
import { Meta } from "./Meta.tsx";
import { failureKey, failureKind } from "./model.ts";

/** The datacenter, each node or a machine; `onPick` takes the text of the level. */
export function LevelPicker({ scope, places, onPick }: { scope: FirewallScope; places: FirewallPlaces; onPick(id: string): void }) {
  const { t } = useI18n();
  const guests = [...places.guests].sort((a, b) => a.vmid - b.vmid);
  const pick = (value: string) => onPick(value === "guest" ? `guest/${guests[0]!.vmid}` : value);
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Field label={t("pve.fw.level")} reserve={false} className="w-full min-w-0 sm:w-72">
        {(tie) => (
          <Select {...tie} value={scope.kind === "guest" ? "guest" : scopeId(scope)} onChange={(event) => pick(event.target.value)}>
            <option value="cluster">{t("pve.fw.level.cluster")}</option>
            {places.nodes.map(({ name, status }) => (
              <option key={name} value={`node/${name}`}>
                {t(status === "offline" ? "pve.fw.level.nodeOff" : "pve.fw.level.node", { name })}
              </option>
            ))}
            {guests.length ? <option value="guest">{t("pve.fw.level.guest")}</option> : null}
          </Select>
        )}
      </Field>
      {scope.kind === "guest" ? (
        <Field label={t("pve.fw.level.guest")} reserve={false} className="w-full min-w-0 sm:w-72">
          {(tie) => (
            <Select {...tie} value={scope.vmid} onChange={(event) => onPick(`guest/${event.target.value}`)}>
              {guests.map(({ vmid, name }) => (
                <option key={vmid} value={vmid}>{`${vmid} ${name}`}</option>
              ))}
            </Select>
          )}
        </Field>
      ) : null}
    </div>
  );
}

function Note({ children }: { children: string }) {
  return (
    <p role="note" className="flex items-start gap-2 text-sm text-warn">
      <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </p>
  );
}

/** On or off, the policies, the coverage of the management and what keeps the rules from being in effect. */
export function LevelSummary({ state }: { state: LevelState }) {
  const { t } = useI18n();
  const { firewall, cluster } = state;
  const { level, enabled, policyIn, policyOut, management, cardsWithout } = firewall;
  const policy = (key: string, value: string | null) => (value === null ? null : <span className="text-sm text-ink-2">{t(key, { policy: t(`pve.fw.act.${value}`) })}</span>);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <StatusBadge tone={enabled ? "ok" : "off"}>{t(enabled ? "pve.fw.isOn" : "pve.fw.isOff")}</StatusBadge>
        {policy("pve.fw.in", policyIn)}
        {policy("pve.fw.out", policyOut)}
        <StatusBadge tone={management.covered ? "ok" : "warn"}>{t(management.covered ? "pve.fw.covered" : "pve.fw.uncovered")}</StatusBadge>
      </div>
      {cluster === false ? <Note>{t("pve.fw.clusterOff")}</Note> : null}
      {cluster === null ? <Note>{t("pve.fw.effectUnknown")}</Note> : null}
      {!enabled && (level.kind === "node" || level.kind === "guest") ? <Note>{t(`pve.fw.${level.kind}Off`)}</Note> : null}
      {management.covered || !management.reason ? null : <Note>{t("pve.fw.why", { reason: reasonText(management.reason, t) })}</Note>}
      {cardsWithout.length ? <Note>{t("pve.fw.cardsWithout", { names: cardsWithout.join(", ") })}</Note> : null}
    </div>
  );
}

export function LevelOptions({ connection, scope, state, read, onEdit }: { connection: string; scope: FirewallScope; state: LevelState; read: ReadFirewall; onEdit(): void }) {
  const { t } = useI18n();
  const { enabled, policyIn, policyOut, filters, builtin } = state.firewall;
  const on = (value: boolean) => <StatusBadge tone={value ? "ok" : "off"}>{t(value ? "pve.fw.on" : "pve.fw.off")}</StatusBadge>;
  const entries = builtin?.entries.length ?? 0;
  return (
    <div className="flex flex-col gap-5 border-t border-rule p-4">
      <Facts
        columns
        rows={[
          [t("pve.fw.firewall"), on(enabled)],
          ...(policyIn === null ? [] : [[t("pve.fw.policyIn"), <Action value={policyIn} />] as const]),
          ...(policyOut === null ? [] : [[t("pve.fw.policyOut"), <Action value={policyOut} />] as const]),
          ...(filters ? FILTERS.map((filter) => [t(`pve.fw.o.${filter}`), on(filters[filter])] as const) : []),
          ...(scope.kind === "cluster" ? [[t("pve.fw.builtin"), builtin === null ? t("pve.fw.builtinUnread") : builtin.exists ? t(entries === 1 ? "pve.fw.oneEntry" : "pve.fw.nEntries", { n: entries }) : t("pve.fw.builtinNone")] as const] : []),
        ]}
      />
      {scope.kind === "node" ? <p className="text-sm text-ink-2">{t("pve.fw.nodePolicy")}</p> : null}
      <Button className="self-start" onClick={onEdit}>
        <Pencil size={16} aria-hidden="true" />
        {t("pve.fw.editOptions")}
      </Button>
      {scope.kind === "cluster" ? null : <FirewallLog key={scopeId(scope)} connection={connection} scope={scope} read={read} />}
    </div>
  );
}

function FirewallLog({ connection, scope, read }: { connection: string; scope: FirewallScope; read: ReadFirewall }) {
  const { t } = useI18n();
  const [lines, setLines] = useState<ProxmoxFirewallReads["log"]["lines"]>();
  const [failure, setFailure] = useState<{ cause: unknown }>();
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true);
    setFailure(undefined);
    try {
      setLines((await read(connection, "log", { ...queryOf(scope), lines: 100 })).lines);
    } catch (cause) {
      setFailure({ cause });
    } finally {
      setLoading(false);
    }
  };
  const reason = failureKey(failureKind(failure?.cause));
  const hint = reason === "pve.err.forbidden" ? t(`pve.fw.forbidden.log.${scope.kind}`, { name: scopeName(scope) }) : t(`${reason}.fix`);
  return (
    <section className="flex flex-col gap-3 border-t border-rule pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-medium">{t("pve.fw.logTitle")}</h3>
          <Meta className="text-sm text-ink-2" items={[t("pve.fw.logHelp")]} />
        </div>
        {failure ? null : (
          <Button busy={loading} onClick={() => void load()}>
            {loading ? null : lines ? <RefreshCw size={16} aria-hidden="true" /> : <FileText size={16} aria-hidden="true" />}
            {t(lines ? "pve.fw.logAgain" : "pve.fw.logShow")}
          </Button>
        )}
      </div>
      {failure ? <ErrorNote message={t(reason)} hint={hint} retryLabel={t("app.retry")} onRetry={() => void load()} /> : null}
      {loading && !lines ? (
        <div role="status" aria-label={t("app.loading")} aria-busy="true">
          <Skeleton className="h-24 w-full" />
        </div>
      ) : null}
      {lines && !failure ? (
        lines.length ? (
          <pre role="region" aria-label={t("pve.fw.logTitle")} tabIndex={0} className="max-h-80 overflow-auto rounded-md border border-rule bg-well px-3 py-2.5 font-mono text-sm leading-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {lines.map(({ text }) => text).join("\n")}
          </pre>
        ) : (
          <p className="text-sm text-ink-2">{t("pve.fw.logEmpty")}</p>
        )
      ) : null}
    </section>
  );
}
