/** The removals of Ansible (spec 0109, T040), each apart from the forms: what goes away, what stays, the difference of the file and the confirmation. */
import { useState } from "react";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleScope, AnsibleSecret } from "../../lib/types.ts";
import { scopeOptions, targetOptions, type Target } from "./ansible.ts";
import { AnsibleOperation, type AnsibleAsk } from "./AnsibleOperation.tsx";

export type Removal =
  | { kind: "project"; name: string }
  | { kind: "host" | "group"; name: string; target: Target }
  | { kind: "var"; name: string; scope: AnsibleScope; target: Target }
  | { kind: "secret"; secret: AnsibleSecret; target: Target };

export function RemoveDialog({ removal, onClose }: { removal: Removal; onClose(changed: boolean): void }) {
  const { t } = useI18n();
  const [anyway, setAnyway] = useState(false);
  const base = { destructive: true, confirmLabel: t("ans.remove"), locked: true };
  const ask = (): AnsibleAsk => {
    if (removal.kind === "project") {
      const { name } = removal;
      return {
        ...base,
        locked: false,
        confirmLabel: t("ans.takeOut"),
        title: t("ans.d.projectRemove", { name }),
        request: { command: ["ansible", "project", "remove"], args: [name], fixed: ["--yes"] },
        body: (data) => (
          <>
            <p>{t("ans.d.projectRemoveBody", { name })}</p>
            {Array.isArray(data?.keysKept) && data.keysKept.length ? <p className="text-ink-2">{t("ans.d.keysKept", { names: data.keysKept.join(", ") })}</p> : null}
          </>
        ),
        done: t("ans.d.projectRemoved"),
      };
    }
    const { target } = removal;
    if (removal.kind === "secret") {
      const { name, scope, usedIn } = removal.secret;
      return {
        ...base,
        title: t("ans.n.remove", { name }),
        // The places are listed here: with the option from the start, the plan comes with the difference of the file.
        request: { command: ["ansible", "secret", "remove"], args: [name], options: { ...targetOptions(target), ...scopeOptions(scope), ...(usedIn.length ? { "allow-in-use": true as const } : {}) }, fixed: ["--yes"] },
        ownNotes: true,
        body: (
          <>
            <p>{t("ans.n.removeBody", { env: target.environment })}</p>
            {usedIn.length ? (
              <div className="flex flex-col gap-1.5">
                <p className="font-medium text-warn">{t("ans.n.inUse")}</p>
                <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto pl-4">
                  {usedIn.map((place) => (
                    <li key={`${place.file}:${place.line}`} className="list-disc font-mono text-code wrap-anywhere">{`${place.file}:${place.line}`}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        ),
        gate: usedIn.length ? { ready: anyway, field: <SwitchRow label={t("ans.n.removeAnyway")} help={t("ans.n.removeAnywayHelp")} checked={anyway} onCheckedChange={setAnyway} /> } : undefined,
        done: t("ans.n.removed", { name }),
      };
    }
    const { kind, name } = removal;
    return {
      ...base,
      title: t(`ans.d.${kind}Remove`, { name }),
      request: { command: ["ansible", kind, "remove"], args: [name], options: { ...targetOptions(target), ...(removal.kind === "var" ? scopeOptions(removal.scope) : {}) }, fixed: ["--yes"] },
      body: <p>{t(`ans.d.${kind}RemoveBody`, { env: target.environment })}</p>,
      done: t(`ans.d.${kind}Removed`, { name }),
    };
  };
  return <AnsibleOperation ask={ask()} onClose={onClose} />;
}
