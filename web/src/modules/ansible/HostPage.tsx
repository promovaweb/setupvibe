/**
 * One machine of an environment, as a full page
 * (`/ansible/:project/:environment/machines/:host`, spec 0111, Lote U4): how
 * Ansible reaches it and each variable in use with the file and the line it
 * comes from, with every action the list has. A secret says so and never
 * shows a value.
 */
import { useState } from "react";
import { ArrowLeft, Braces, ChevronDown, Info, KeySquare, PencilLine, PlugZap, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useRoute } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, enter, PageHeader } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { DropdownMenu, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { AnsibleHost, AnsibleScope } from "../../lib/types.ts";
import { decodeSegment, listState } from "../../lib/url.ts";
import { DetailSkeleton } from "../proxmox/DetailSkeleton.tsx";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, scopeOfFile, shown, type AnsibleCalls, type Target } from "./ansible.ts";
import { useChecks } from "./checks.ts";
import { CheckBadge } from "./ConnectionDialog.tsx";
import { MachineDialogs, type MachineAsk } from "./MachineDialogs.tsx";
import { ReadFailure, useRead } from "./parts.tsx";
import { Missing, PlaceBody, usePlace } from "./place.tsx";
import { HOST_ROUTE, tabHref } from "./routes.ts";

export function HostPage({ calls = CALLS }: { calls?: AnsibleCalls }) {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const [, params] = useRoute<{ project: string; environment: string; host: string }>(HOST_ROUTE);
  const target: Target = { project: decodeSegment(params?.project), environment: decodeSegment(params?.environment) };
  const { project, environment } = target;
  const name = decodeSegment(params?.host);
  const [asked, setAsked] = useState<MachineAsk>();
  const [turn, setTurn] = useState(0);
  const [checks, addChecks] = useChecks();
  const place = usePlace(calls, project);
  const inventory = useRead(() => calls.read(project, "inventory", { env: environment }), [project, environment]);
  const host = inventory.data?.hosts.find((entry) => entry.name === name);
  const check = checks.get(name);
  const list = tabHref(target, "machines");

  const reload = () => {
    inventory.reload();
    setTurn((value) => value + 1);
  };
  const close = (changed: boolean) => {
    const removed = asked?.kind === "remove" && asked.removal.kind === "host";
    setAsked(undefined);
    if (!changed) return;
    if (removed) navigate(list, { state: listState() });
    else reload();
  };
  const code = (value: unknown) => <span className="font-mono text-code">{shown(value)}</span>;

  return (
    <>
      <PageHeader
        title={name}
        icon={conceptIcon("host")}
        meta={
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
            {host?.readOnly ? <StatusBadge tone="off">{t("ans.readOnly")}</StatusBadge> : null}
            <Meta items={[project, environment]} />
          </div>
        }
        actions={
          <>
            <Button asChild className="pointer-coarse:min-h-11 pointer-coarse:min-w-11">
              <Link href={list} state={listState()}>
                <ArrowLeft size={16} aria-hidden="true" />
                <ActionText>{t("ans.dt.back")}</ActionText>
              </Link>
            </Button>
            {host ? (
              <>
                <Button onClick={() => setAsked({ kind: "var", scope: { kind: "host", name } })}>
                  <Plus size={16} aria-hidden="true" />
                  <ActionText>{t("ans.newVar")}</ActionText>
                </Button>
                {host.readOnly ? null : (
                  <Button onClick={() => setAsked({ kind: "host", host })}>
                    <PencilLine size={16} aria-hidden="true" />
                    <ActionText>{t("ans.edit")}</ActionText>
                  </Button>
                )}
                <DropdownMenu
                  label={t("mod.actionsOf", { name })}
                  trigger={
                    <>
                      <ActionText>{t("mod.actions")}</ActionText>
                      <ChevronDown size={14} aria-hidden="true" />
                    </>
                  }
                  items={[
                    { label: t("ans.test"), icon: PlugZap, onSelect: () => setAsked({ kind: "test", limit: name }) },
                    { label: t("ans.readFacts"), icon: Info, onSelect: () => setAsked({ kind: "facts", host: name }) },
                    ...(host.readOnly ? [] : [{ label: t("ans.remove"), icon: Trash2, onSelect: () => setAsked({ kind: "remove", removal: { kind: "host", name, target } }) }]),
                  ]}
                />
              </>
            ) : null}
            <Button onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("ans.reload")}</ActionText>
            </Button>
          </>
        }
      />
      <PlaceBody target={target} place={place}>
        {host ? (
          <>
            <Panel aria-labelledby="sv-ans-host-facts" style={enter(1)} className="enter-rise h-auto">
              <PanelHeader id="sv-ans-host-facts" title={t("ans.dt.details")} icon={conceptIcon("host")} />
              <div className="p-4">
                <Facts
                  columns
                  rows={[
                    [t("ans.address"), code(host.address)],
                    [t("ans.user"), code(host.user)],
                    [t("ans.port"), code(host.port)],
                    [t("ans.groups"), host.groups.length ? <Meta items={host.groups} /> : null],
                    ...(check ? [[t("ans.connection"), <CheckBadge check={check} />] as const] : []),
                  ]}
                />
              </div>
            </Panel>
            <HostVariables
              target={target}
              host={host}
              turn={turn}
              calls={calls}
              onVariable={(variable, scope) => setAsked({ kind: "var", variable, scope })}
              onRemoveVariable={(variable, scope) => setAsked({ kind: "remove", removal: { kind: "var", name: variable, scope, target } })}
            />
          </>
        ) : inventory.data ? (
          <Missing title={t("ans.dt.noHost")} body={t("ans.dt.noHostBody", { name, env: environment })} href={list} state={listState()} action={t("ans.dt.backToHosts")} />
        ) : inventory.failed ? (
          <ReadFailure refusal={inventory.refusal} message={t("ans.inventoryError")} onRetry={reload} />
        ) : (
          <DetailSkeleton />
        )}
      </PlaceBody>
      <MachineDialogs target={target} inventory={inventory.data} calls={calls} asked={asked} onAsk={setAsked} onClose={close} onChecks={addChecks} />
    </>
  );
}

interface HostVariablesProps {
  target: Target;
  host: AnsibleHost;
  /** Changes after each edit; the variables are read again. */
  turn: number;
  calls: AnsibleCalls;
  onVariable(variable: { name: string; value: string }, scope: AnsibleScope): void;
  onRemoveVariable(name: string, scope: AnsibleScope): void;
}

function HostVariables({ target, host, turn, calls, onVariable, onRemoveVariable }: HostVariablesProps) {
  const { t } = useI18n();
  const detail = useRead(() => calls.read(target.project, "host", { env: target.environment, host: host.name }), [target.project, target.environment, host.name, turn]);
  const variables = detail.data?.host.variables ?? [];
  const id = "sv-ans-host-vars";
  return (
    <Panel aria-labelledby={id} style={enter(2)} className="enter-rise h-auto">
      <PanelHeader id={id} title={t("ans.variables")} icon={Braces} />
      <div className="p-4">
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
                <li key={variable.name} className="flex min-h-12 items-center justify-between gap-2 border-b border-rule py-2 last:border-b-0">
                  <div className="grid min-w-0 flex-1 gap-x-6 gap-y-0.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)] lg:items-center">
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
                  ) : (
                    // The room of the two buttons, so the columns line up with the other rows.
                    <span aria-hidden="true" className="w-18 shrink-0 max-lg:hidden" />
                  )}
                </li>
              );
            })}
          </ul>
        </RegionState>
      </div>
    </Panel>
  );
}
