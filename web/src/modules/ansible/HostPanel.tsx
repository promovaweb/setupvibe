/** One machine of the inventory (spec 0109, T039): how Ansible reaches it and each variable in use with the file and the line it comes from. A secret says so and never shows a value. */
import { KeySquare, PencilLine, Plus, Server, Trash2 } from "lucide-react";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleHost, AnsibleScope } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, scopeOfFile, shown, type AnsibleCalls, type Target } from "./ansible.ts";
import { Section, useRead } from "./parts.tsx";

interface HostPanelProps {
  target: Target;
  host: AnsibleHost;
  /** Changes after each edit; the variables are read again. */
  turn?: number;
  calls?: AnsibleCalls;
  /** A new variable, or the change of one that exists. */
  onVariable(variable?: { name: string; value: string }, scope?: AnsibleScope): void;
  onRemoveVariable(name: string, scope: AnsibleScope): void;
  onEdit(): void;
}

export function HostPanel({ target, host, turn = 0, calls = CALLS, onVariable, onRemoveVariable, onEdit }: HostPanelProps) {
  const { t } = useI18n();
  const url = useUrlState();
  const detail = useRead(() => calls.read(target.project, "host", { env: target.environment, host: host.name }), [target.project, target.environment, host.name, turn]);
  const variables = detail.data?.host.variables ?? [];
  const code = (value: unknown) => <span className="font-mono text-code">{shown(value)}</span>;
  return (
    <DetailPanel
      title={host.name}
      icon={Server}
      closeHref={url.href({ host: null })}
      closeLabel={t("ans.closeHost", { name: host.name })}
      footer={
        <>
          <Button onClick={() => onVariable()}>
            <Plus size={16} aria-hidden="true" />
            {t("ans.newVar")}
          </Button>
          {host.readOnly ? null : (
            <Button onClick={onEdit}>
              <PencilLine size={16} aria-hidden="true" />
              {t("ans.edit")}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {host.readOnly ? <StatusBadge tone="off">{t("ans.readOnly")}</StatusBadge> : null}
        <Facts
          rows={[
            [t("ans.address"), code(host.address)],
            [t("ans.user"), code(host.user)],
            [t("ans.port"), code(host.port)],
            [t("ans.groups"), host.groups.length ? <Meta items={host.groups} /> : null],
          ]}
        />
        <Section title={t("ans.variables")}>
          <RegionState
            loading={detail.loading}
            failed={detail.failed}
            ready={detail.data !== undefined}
            empty={variables.length === 0}
            skeleton={<Skeleton className="h-24 w-full" />}
            error={t("ans.hostError")}
            onRetry={detail.reload}
            whenEmpty={<p className="text-sm text-ink-2">{t("ans.noVariables")}</p>}
          >
            <ul aria-label={t("ans.variables")} className="flex flex-col">
              {variables.map((variable) => {
                const scope = scopeOfFile(variable.file);
                // Only a simple value in a file of variables has a form; the rest is edited in the project.
                const editable = scope && !variable.secret && typeof variable.value !== "object";
                return (
                  <li key={variable.name} className="flex items-start justify-between gap-2 border-b border-rule py-2 last:border-b-0">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-mono text-code font-medium wrap-anywhere">{variable.name}</span>
                      {variable.secret ? (
                        <span className="flex items-center gap-1 text-sm text-ink-2">
                          <KeySquare size={14} aria-hidden="true" />
                          <span>{t("ans.isSecret")}</span>
                        </span>
                      ) : (
                        <span className="font-mono text-code wrap-anywhere">{shown(variable.value)}</span>
                      )}
                      {variable.file ? <span className="font-mono text-xs wrap-anywhere text-ink-2">{variable.line ? `${variable.file}:${variable.line}` : variable.file}</span> : null}
                    </div>
                    {editable ? (
                      <div className="flex shrink-0">
                        <Button variant="ghost" size="icon" aria-label={t("ans.f.editVar", { name: variable.name })} onClick={() => onVariable({ name: variable.name, value: String(variable.value ?? "") }, scope)}>
                          <PencilLine size={16} aria-hidden="true" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={t("ans.d.varRemove", { name: variable.name })} onClick={() => onRemoveVariable(variable.name, scope)}>
                          <Trash2 size={16} aria-hidden="true" />
                        </Button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </RegionState>
        </Section>
      </div>
    </DetailPanel>
  );
}
