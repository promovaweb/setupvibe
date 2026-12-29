/** The dialogs about the machines of an environment (spec 0109, T040), opened from the list and from the page of a machine. */
import type { AnsibleGroup, AnsibleHost, AnsibleHostCheck, AnsibleInventoryData, AnsibleScope } from "../../lib/types.ts";
import { flatGroups, type AnsibleCalls, type Places, type Target } from "./ansible.ts";
import { ConnectionDialog, FactsDialog } from "./ConnectionDialog.tsx";
import { GroupDialog } from "./GroupDialog.tsx";
import { HostDialog } from "./HostDialog.tsx";
import { RemoveDialog, type Removal } from "./RemoveDialog.tsx";
import { SecretDialog } from "./SecretDialog.tsx";
import { VarDialog } from "./VarDialog.tsx";

export type MachineAsk =
  | { kind: "host"; host?: AnsibleHost }
  | { kind: "group" }
  | { kind: "test"; limit?: string }
  | { kind: "facts"; host: string }
  | { kind: "var"; scope: AnsibleScope; variable?: { name: string; value: string } }
  | { kind: "secret"; name: string; scope: AnsibleScope }
  | { kind: "remove"; removal: Removal };

/** The groups a machine is written in; the ones above come by them. */
const directGroups = (groups: readonly AnsibleGroup[], host: string): string[] => [...new Set(groups.flatMap((group) => [...(group.name !== "all" && group.name !== "ungrouped" && group.hosts.includes(host) ? [group.name] : []), ...directGroups(group.children, host)]))];

interface MachineDialogsProps {
  target: Target;
  inventory?: AnsibleInventoryData;
  /** Group a new machine starts in. */
  group?: string;
  calls: AnsibleCalls;
  asked?: MachineAsk;
  /** One dialog leads to another. */
  onAsk(ask: MachineAsk): void;
  onClose(changed: boolean): void;
  onChecks(rows: AnsibleHostCheck[]): void;
}

export function MachineDialogs({ target, inventory, group, calls, asked, onAsk, onClose, onChecks }: MachineDialogsProps) {
  if (!asked) return null;
  const groups = inventory?.groups ?? [];
  const places: Places = { groups: [...new Set(flatGroups(groups).map((entry) => entry.name))].filter((name) => name !== "ungrouped"), hosts: inventory?.hosts.map((host) => host.name) ?? [] };
  switch (asked.kind) {
    case "host":
      return <HostDialog target={target} groups={places.groups} group={group} host={asked.host && { ...asked.host, direct: directGroups(groups, asked.host.name) }} onClose={onClose} />;
    case "group":
      return <GroupDialog target={target} groups={places.groups} onClose={onClose} />;
    case "var":
      return <VarDialog target={target} places={places} scope={asked.scope} variable={asked.variable} onSecret={(name, scope) => onAsk({ kind: "secret", name, scope })} onClose={onClose} />;
    case "secret":
      return <SecretDialog target={target} places={places} ask={{ name: asked.name, scope: asked.scope }} calls={calls} onClose={onClose} />;
    case "remove":
      return <RemoveDialog removal={asked.removal} onClose={onClose} />;
    case "facts":
      return <FactsDialog target={target} host={asked.host} onClose={() => onClose(false)} />;
    case "test":
      return (
        <ConnectionDialog
          target={target}
          limit={asked.limit}
          onClose={(rows) => {
            onClose(false);
            onChecks(rows);
          }}
        />
      );
  }
}
