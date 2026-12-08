/**
 * Settings view of the Tailscale module (spec 0049, US-003): the node
 * settings of `tailscale set`, read from `GET /api/v1/tailscale/prefs`.
 * Each on and off is a Switch; the switch shows the current value and a
 * click asks the operation dialog to change it, so the value changes only
 * after the command ran and the settings were read again. The sensitive
 * changes (offer or use an exit node, turn Tailscale SSH off, shields up)
 * open an alert dialog and carry `--confirm-sensitive`. Text settings
 * (exit node, name, advertised routes) have their own field and button.
 * When a change needs sudo, the view says how to skip it with `--operator`.
 */
import { useEffect, useState } from "react";
import { Route, ServerCog, Shield, TriangleAlert } from "lucide-react";
import type { OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Code } from "../../components/ui/inline-code.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { TailscaleSettings } from "../../lib/types.ts";

type BoolKey = "acceptRoutes" | "acceptDns" | "advertiseExitNode" | "exitNodeAllowLan" | "ssh" | "shieldsUp" | "autoUpdate";

/** The switches, in the order of the TUI, with the option of `tailscale set` and when the change is sensitive. */
const SWITCHES: ReadonlyArray<{ key: BoolKey; option: string; sensitive?: (on: boolean) => boolean }> = [
  { key: "acceptRoutes", option: "accept-routes" },
  { key: "acceptDns", option: "accept-dns" },
  { key: "advertiseExitNode", option: "advertise-exit-node", sensitive: (on) => on },
  { key: "exitNodeAllowLan", option: "exit-node-allow-lan" },
  { key: "ssh", option: "ssh", sensitive: (on) => !on },
  { key: "shieldsUp", option: "shields-up", sensitive: (on) => on },
  { key: "autoUpdate", option: "auto-update" },
];

export function SettingsView({ onAsk, turn }: { onAsk(ask: OperationAsk): void; /** Changes after an operation, to read the settings again. */ turn: number }) {
  const { t } = useI18n();
  const prefs = useResource(api.tailscalePrefs, [turn]);
  const data = prefs.data;
  const [exitNode, setExitNode] = useState("");
  const [hostname, setHostname] = useState("");
  const [routes, setRoutes] = useState("");
  useEffect(() => {
    if (!data) return;
    setExitNode(data.settings.exitNode);
    setHostname(data.settings.hostname);
    setRoutes(data.settings.advertiseRoutes.join(","));
  }, [data]);

  const toggle = (key: BoolKey, option: string, on: boolean, sensitive: boolean) =>
    onAsk({
      title: t("tsw.set.askTitle", { name: t(`ts.set.${key}`), value: on ? t("tsw.set.on") : t("tsw.set.off") }),
      ...(sensitive ? { alert: true, warning: t(`tsw.set.warn.${key}`) } : {}),
      request: { command: ["tailscale", "set"], args: [], options: { [option]: on ? "on" : "off", ...(sensitive ? { "confirm-sensitive": true as const } : {}) } },
      done: t("tsw.set.done"),
    });
  const useExitNode = () => {
    const value = exitNode || "off";
    const sensitive = value !== "off";
    onAsk({
      title: sensitive ? t("tsw.set.exitTitle", { name: value }) : t("tsw.set.exitOffTitle"),
      ...(sensitive ? { alert: true, warning: t("tsw.set.warn.exitNode", { name: value }) } : {}),
      request: { command: ["tailscale", "set"], args: [], options: { "exit-node": value, ...(sensitive ? { "confirm-sensitive": true as const } : {}) } },
      done: t("tsw.set.done"),
    });
  };
  const saveText = (option: string, name: string, value: string) =>
    onAsk({ title: t("tsw.set.askTitle", { name, value: value || t("tsw.set.off") }), request: { command: ["tailscale", "set"], args: [], options: { [option]: value || "off" } }, done: t("tsw.set.done") });

  return (
    <RegionState
      loading={prefs.loading}
      failed={prefs.failed}
      ready={!!data}
      skeleton={<Skeleton className="h-64 w-full" />}
      error={t("tsw.set.error")}
      onRetry={prefs.reload}
    >
      {data?.sudoRequired ? (
        <p role="note" style={enter(1)} className="enter-rise flex items-start gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-warn">
          <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span className="min-w-0">
            {t("tsw.set.sudo")} <Code>sudo tailscale set --operator=$USER</Code>
          </span>
        </p>
      ) : null}
      {data ? (
        <div data-layout="fluid" style={enter(2)} className="enter-rise grid gap-gutter 2xl:grid-cols-2">
          <Panel aria-labelledby="sv-ts-switches">
            <PanelHeader id="sv-ts-switches" title={t("tsw.set.node")} icon={ServerCog} />
            <div className="flex flex-col gap-4 p-4">
              {SWITCHES.map(({ key, option, sensitive }) => {
                const on = (data.settings as TailscaleSettings)[key];
                return (
                  <SwitchRow
                    key={key}
                    label={t(`ts.set.${key}`)}
                    help={t(`ts.help.${key}`)}
                    stateText={on ? t("tsw.set.on") : t("tsw.set.off")}
                    checked={on}
                    onCheckedChange={() => toggle(key, option, !on, sensitive?.(!on) ?? false)}
                  />
                );
              })}
            </div>
          </Panel>
          <div className="flex flex-col gap-gutter">
            <Panel aria-labelledby="sv-ts-exit">
              <PanelHeader id="sv-ts-exit" title={t("tsw.set.traffic")} icon={Shield} />
              <div className="flex flex-col gap-3 p-4">
                <Field label="Exit node" help={t("ts.help.exitNode")}>
                  {(props) => (
                    <Select {...props} value={exitNode} onChange={(event) => setExitNode(event.target.value)}>
                      <option value="">{t("tsw.set.noExit")}</option>
                      {data.exitNodes.map((node) => (
                        <option key={node.name} value={node.name}>
                          {`${node.name} · ${node.ip}${node.online ? "" : ` · ${t("ts.offline")}`}`}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <div>
                  <Button onClick={useExitNode} disabled={exitNode === data.settings.exitNode}>
                    {exitNode ? t("tsw.set.useExit") : t("tsw.set.stopExit")}
                  </Button>
                </div>
              </div>
            </Panel>
            <Panel aria-labelledby="sv-ts-names">
              <PanelHeader id="sv-ts-names" title={t("tsw.set.names")} icon={Route} />
              <div className="flex flex-col gap-3 p-4">
                <Field label={t("ts.set.hostname")} help={t("ts.help.hostname")}>
                  {(props) => <Input {...props} value={hostname} onChange={(event) => setHostname(event.target.value.trim())} />}
                </Field>
                <div>
                  <Button onClick={() => saveText("hostname", t("ts.set.hostname"), hostname)} disabled={hostname === data.settings.hostname}>
                    {t("tsw.set.save")}
                  </Button>
                </div>
                <Field label={t("ts.set.advertiseRoutes")} help={t("ts.help.advertiseRoutes")}>
                  {(props) => <Input {...props} placeholder="10.0.0.0/24" value={routes} onChange={(event) => setRoutes(event.target.value.replace(/\s+/g, ""))} />}
                </Field>
                <div>
                  <Button onClick={() => saveText("advertise-routes", t("ts.set.advertiseRoutes"), routes)} disabled={routes === data.settings.advertiseRoutes.join(",")}>
                    {t("tsw.set.save")}
                  </Button>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      ) : null}
    </RegionState>
  );
}
