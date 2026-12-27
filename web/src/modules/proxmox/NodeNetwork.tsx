/** DNS and time of a node (spec 0106, T029), each by its own read and with its own edition. */
import { useState } from "react";
import { Pencil } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { wallClock } from "./node.ts";
import { NodeNetworkDialog } from "./NodeNetworkDialog.tsx";
import { NodeRegion, useNodeResource, type NodePart } from "./NodeRegion.tsx";

export function NodeNetwork({ connection, node, load }: NodePart) {
  const { t, language } = useI18n();
  const [editing, setEditing] = useState<"dns" | "time">();
  const dns = useNodeResource(() => load(connection, node, "dns"), [connection, node]);
  const time = useNodeResource(() => load(connection, node, "time"), [connection, node]);
  const mono = (text: string | null | undefined) => (text ? <span className="font-mono">{text}</span> : undefined);
  const edit = (what: "dns" | "time") => (
    <Button onClick={() => setEditing(what)}>
      <Pencil size={16} aria-hidden="true" />
      {t(what === "dns" ? "pve.nd.editDns" : "pve.nd.editTime")}
    </Button>
  );
  return (
    <div className="grid items-start gap-gutter lg:grid-cols-2">
      <Panel aria-labelledby="sv-nd-dns" className="h-auto">
        <PanelHeader id="sv-nd-dns" title={t("pve.nd.dns")} icon={conceptIcon("network")}>
          {dns.data ? edit("dns") : null}
        </PanelHeader>
        <div className="p-4">
          <NodeRegion node={node} resource={dns} rows={3}>
            {({ dns: { servers, search } }) => (
              <Facts
                rows={[
                  ...(servers.length ? servers.map((server, index) => [t("pve.nd.server", { n: index + 1 }), mono(server)] as const) : [[t("pve.nd.servers"), t("pve.nd.noServer")] as const]),
                  [t("pve.nd.search"), mono(search)],
                ]}
              />
            )}
          </NodeRegion>
        </div>
      </Panel>
      <Panel aria-labelledby="sv-nd-time" className="h-auto">
        <PanelHeader id="sv-nd-time" title={t("pve.nd.time")} icon={conceptIcon("timezone")}>
          {time.data ? edit("time") : null}
        </PanelHeader>
        <div className="p-4">
          <NodeRegion node={node} resource={time} rows={3}>
            {({ time: { timezone, local, utc } }) => (
              <Facts
                rows={[
                  [t("pve.nd.timezone"), timezone],
                  [t("pve.nd.local"), <span className="num">{wallClock(local, language)}</span>],
                  [t("pve.nd.utc"), <span className="num">{wallClock(utc?.slice(0, 19) ?? null, language)}</span>],
                ]}
              />
            )}
          </NodeRegion>
        </div>
      </Panel>
      {editing === "dns" && dns.data ? (
        <NodeNetworkDialog
          connection={connection}
          node={node}
          dns={dns.data.dns}
          onClose={(changed) => {
            setEditing(undefined);
            if (changed) dns.reload();
          }}
        />
      ) : null}
      {editing === "time" && time.data ? (
        <NodeNetworkDialog
          connection={connection}
          node={node}
          timezone={time.data.time.timezone}
          onClose={(changed) => {
            setEditing(undefined);
            if (changed) time.reload();
          }}
        />
      ) : null}
    </div>
  );
}
