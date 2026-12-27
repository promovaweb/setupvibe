/**
 * Form of a network interface (spec 0099, T030): it creates a bridge, a VLAN
 * or a bond, or changes the one in `row`, where only what is different is
 * sent. What it saves waits to be applied, and the plan says so. A change that
 * touches the interface the node is reached by asks one more confirmation.
 */
import { useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ListChecks, TriangleAlert } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { Switch, SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxInterface, ProxmoxNetworkData } from "../../lib/types.ts";
import { Meta } from "./Meta.tsx";
import {
  BOND_MODES, dynamicFamilies, FAMILIES, fieldText, fieldValue, freeParts, interfaceValues, networkCreateRequest, networkSetRequest, NEW_TYPES, newValues, touchesManagement, typeText, validateNetwork, valueName, vlanDevices, vlanInName,
  type NetworkValues, type NewType,
} from "./network.ts";
import { NetworkOperation, PlanWarning, type NetworkAsk } from "./NetworkOperation.tsx";
import { RadioCards } from "./RadioCards.tsx";
import { usePlannedForm } from "./usePlannedForm.ts";

interface NetworkDialogProps {
  connection: string;
  /** The network as the section read it: what is free, the names and the gateways come from it. */
  network: ProxmoxNetworkData;
  /** The interface to change; without it, the form creates one. */
  row?: ProxmoxInterface;
  onClose(changed: boolean): void;
  /** Values the form opens with, over the ones it starts from. */
  initial?: Partial<NetworkValues>;
}

type TextField = "name" | "vlanId" | "address" | "gateway" | "address6" | "gateway6" | "mtu" | "comment";

/** Several interfaces of a list, one toggle each, as the machines of a backup job; the error and the help are tied to the group. */
function PartsField({ label, help, error, empty, options, value, onChange }: { label: string; help: string; error?: string; empty: string; options: readonly ProxmoxInterface[]; value: readonly string[]; onChange(value: string[]): void }) {
  const { t } = useI18n();
  const id = useId();
  return (
    <div role="group" aria-label={label} aria-describedby={id} className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      {options.length ? (
        <ul className={`relative max-h-60 overflow-y-auto rounded-md border ${error ? "border-error" : "border-rule-strong"}`}>
          {options.map((row) => (
            <li key={row.name} className="relative border-b border-rule last:border-b-0">
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm transition-colors duration-(--dur-micro) hover:bg-well pointer-coarse:min-h-11">
                <Switch size="sm" aria-label={row.name} checked={value.includes(row.name)} onCheckedChange={(on) => onChange(on ? [...value, row.name] : value.filter((name) => name !== row.name))} />
                <span className="min-w-0 flex-1 wrap-anywhere">{row.name}</span>
                <Meta className="shrink-0 text-ink-2" items={[typeText(row, t), t(row.management ? "pve.nw.management" : row.active ? "pve.nw.active" : "pve.nw.inactive")]} />
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm">{empty}</p>
      )}
      <p id={id} className={`text-sm ${error ? "text-error" : "text-ink-2"}`}>
        {error ?? help}
      </p>
    </div>
  );
}

export function NetworkDialog({ connection, network, row, onClose, initial }: NetworkDialogProps) {
  const { t } = useI18n();
  const formId = useId();
  const nodes = network.nodes.map((entry) => entry.node);
  const [values, setValues] = useState<NetworkValues>(() => ({ ...(row ? interfaceValues(row) : newValues(nodes[0] ?? "")), ...initial }));
  // A field says what is wrong once it was left.
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const { planned, setPlanned, leave, settle } = usePlannedForm<NetworkValues>(onClose);

  const physical = row?.type === "eth";
  const type = row?.type === "vlan" || row?.type === "bond" || row?.type === "bridge" ? row.type : values.type;
  const errors = validateNetwork(network, values, row);
  const dynamic = dynamicFamilies(row);
  // A physical interface takes no address here, so one the network gives cannot stay.
  const stuck = physical && dynamic.length > 0;
  const touches = row !== undefined && touchesManagement(network, row, values);
  const known = Boolean(network.nodes.find((entry) => entry.node === values.node)?.management.length);
  const changed = !row || networkSetRequest(connection, row, values) !== undefined;
  const ready = !stuck && changed && !Object.keys(errors).length && (!touches || values.allow);

  const ask = useMemo<NetworkAsk | undefined>(() => {
    if (!planned) return undefined;
    const request = row ? networkSetRequest(connection, row, planned) : networkCreateRequest(connection, network, planned);
    if (!request) return undefined;
    const name = row?.name ?? valueName(network, planned);
    return {
      title: t(row ? "pve.nw.changeOf" : "pve.nw.create", { name }),
      node: planned.node,
      request,
      body: (plan) => (
        <>
          {/* The warning of a creation has one meaning; the ones of a change come with the extra confirmation. */}
          {!row && plan.warning ? <PlanWarning>{t("pve.nw.takes", { node: planned.node })}</PlanWarning> : null}
          {plan.changes ? (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">{t("pve.nw.changes")}</h3>
              <table className="w-full table-fixed border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-rule text-ink-2">
                    {["pve.nw.field", "pve.nw.current", "pve.nw.next"].map((key) => (
                      <th key={key} scope="col" className="py-1.5 pr-3 font-medium last:pr-0">
                        {t(key)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {plan.changes.map(({ field, current, next }) => (
                    <tr key={field} className="border-b border-rule align-top last:border-b-0">
                      <th scope="row" className="py-2 pr-3 font-normal text-ink-2">{fieldText(field, t)}</th>
                      <td className="py-2 pr-3">{fieldValue(field, current, t)}</td>
                      <td className="py-2 font-medium">{fieldValue(field, next, t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : null}
          {plan.values ? (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">{t("pve.nw.values")}</h3>
              <Facts rows={[[t("pve.node"), planned.node], [t("pve.type"), t(`pve.nw.type.${planned.type}`)], ...plan.values.map(({ field, value }) => [fieldText(field, t), fieldValue(field, value, t)] as const)]} />
            </section>
          ) : null}
          <p className="text-sm text-ink-2">{t("pve.nw.onlySaved")}</p>
        </>
      ),
      done: t(row ? "pve.nw.changed" : "pve.nw.created", { name }),
      lines: () => [t("pve.nw.stillPending")],
    };
  }, [planned, row, connection, network, t]);

  if (ask) return <NetworkOperation ask={ask} onClose={settle} />;

  const set = (change: Partial<NetworkValues>) => setValues((current) => ({ ...current, ...change }));
  const leaveField = (field: string) => setLeft((current) => new Set(current).add(field));
  const message = (field: string) => (errors[field] && left.has(field) ? t(errors[field].key, errors[field].values) : undefined);
  const text = (field: TextField, label: string, more: { help?: string; placeholder?: string; mono?: boolean; value?: string; numeric?: boolean } = {}) => (
    <Field label={label} help={more.help} error={message(field)} className="min-w-0">
      {(tie) => (
        <Input {...tie} name={field} className={more.mono ? "num" : undefined} autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode={more.numeric ? "numeric" : undefined} placeholder={more.placeholder} value={more.value ?? values[field] ?? ""} onChange={(event) => set({ [field]: event.target.value })} onBlur={() => leaveField(field)} />
      )}
    </Field>
  );
  const select = (field: "node" | "vlanDevice" | "bondMode" | "bondPrimary", label: string, options: ReadonlyArray<readonly [value: string, label: string]>, onChange: (value: string) => void, none?: string) => (
    <Field label={label} error={message(field)} className="min-w-0">
      {(tie) => (
        <Select {...tie} name={field} value={values[field]} onChange={(event) => onChange(event.target.value)} onBlur={() => leaveField(field)}>
          {none === undefined ? null : <option value="">{none}</option>}
          {options.map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
  const parts = (field: "ports" | "members") => (
    <PartsField
      label={t(`pve.nw.f.${field}`)}
      help={t(`pve.nw.f.${field}Help`)}
      error={message(field)}
      empty={t("pve.nw.f.noFree")}
      options={freeParts(network, values.node, field, row)}
      value={values[field]}
      onChange={(next) => {
        leaveField(field);
        // A member that leaves is no longer the primary one.
        set({ [field]: next, ...(field === "members" && !next.includes(values.bondPrimary) ? { bondPrimary: "" } : {}) });
      }}
    />
  );
  const fixed = row?.type === "vlan" ? vlanInName(row) : { device: false, id: false };
  const vlanName = valueName(network, values);

  const own: Record<NewType, () => ReactNode> = {
    bridge: () => (
      <>
        {parts("ports")}
        <SwitchRow label={t("pve.nw.f.vlanAware")} help={t("pve.nw.f.vlanAwareHelp")} checked={values.vlanAware} onCheckedChange={(vlanAware) => set({ vlanAware })} />
      </>
    ),
    vlan: () =>
      fixed.device ? (
        <div className="flex flex-col gap-2">
          <Facts rows={[[t("pve.nw.f.device"), values.vlanDevice], [t("pve.nw.f.vlanId"), values.vlanId]]} />
          <p className="text-sm text-ink-2">{t("pve.nw.f.vlanInName")}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
            {select("vlanDevice", t("pve.nw.f.device"), vlanDevices(network, values.node, row).map((entry) => [entry.name, `${entry.name} (${typeText(entry, t)})`] as const), (vlanDevice) => set({ vlanDevice }), t("pve.choose"))}
            {fixed.id ? <Facts rows={[[t("pve.nw.f.vlanId"), values.vlanId]]} /> : text("vlanId", t("pve.nw.f.vlanId"), { mono: true, numeric: true, placeholder: "30" })}
          </div>
          {row ? null : (
            <p aria-live="polite" className="flex flex-wrap items-baseline gap-x-3 text-sm">
              <span className="text-ink-2">{t("pve.nw.f.vlanName")}</span>
              <span className={vlanName ? "font-medium wrap-anywhere" : "text-ink-2"}>{vlanName || t("pve.nw.f.vlanNameEmpty")}</span>
            </p>
          )}
        </div>
      ),
    bond: () => (
      <>
        {parts("members")}
        <div className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
          {select("bondMode", t("pve.nw.f.mode"), BOND_MODES.map((mode) => [mode, mode] as const), (bondMode) => set({ bondMode, ...(bondMode === "active-backup" ? {} : { bondPrimary: "" }) }))}
          {values.bondMode === "active-backup" ? select("bondPrimary", t("pve.nw.f.primary"), values.members.map((name) => [name, name] as const), (bondPrimary) => set({ bondPrimary }), t("pve.nw.f.noPrimary")) : null}
        </div>
      </>
    ),
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready) setPlanned(values);
  };
  return (
    <Dialog
      variant="wide"
      title={row ? t("pve.nw.editOf", { name: row.name }) : t("pve.nw.new")}
      onClose={leave}
      footer={
        <>
          <Button onClick={leave}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" disabled={!ready}>
            <ListChecks size={16} aria-hidden="true" />
            {t(row ? "pve.update" : "pve.f.plan")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {stuck ? (
          <PlanWarning>{t("pve.nw.dynamicEth")}</PlanWarning>
        ) : (
          dynamic.map(({ label }) => <PlanWarning key={label}>{t("pve.nw.dynamic", { family: label })}</PlanWarning>)
        )}
        {row ? null : (
          <>
            <RadioCards
              label={t("pve.nw.f.kind")}
              value={values.type}
              options={NEW_TYPES.map((value) => ({ value, label: t(`pve.nw.type.${value}`), help: t(`pve.nw.kind.${value}`) }))}
              onChange={(next) => {
                setLeft(new Set());
                set({ type: next, name: undefined });
              }}
            />
            {nodes.length > 1 || type !== "vlan" ? (
              <div className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
                {/* What is free, the names and the base of a VLAN are of one node. */}
                {nodes.length > 1 ? select("node", t("pve.node"), nodes.map((node) => [node, node] as const), (node) => set({ node, name: undefined, ports: [], members: [], bondPrimary: "", vlanDevice: "" })) : null}
                {type === "vlan" ? null : text("name", t("pve.nw.f.name"), { help: t("pve.nw.f.nameHelp"), value: values.name ?? valueName(network, values) })}
              </div>
            ) : null}
          </>
        )}
        {physical ? null : (
          <>
            {own[type]()}
            <fieldset className="min-w-0 rounded-md border border-rule px-3 pt-1 pb-2">
              <legend className="px-1 text-sm font-medium">{t("pve.nw.f.addresses")}</legend>
              {FAMILIES.map(({ label, address, gateway, sample }) => (
                <div key={label} className="grid gap-x-4 gap-y-2.5 sm:grid-cols-[minmax(0,4fr)_minmax(0,3fr)]">
                  {text(address, t("pve.nw.f.address", { family: label }), { placeholder: sample[0], mono: true })}
                  {text(gateway, t("pve.nw.f.gateway", { family: label }), { placeholder: sample[1], mono: true })}
                </div>
              ))}
            </fieldset>
          </>
        )}
        <div className="grid gap-x-4 gap-y-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
          {text("mtu", t("pve.nw.f.mtu"), { help: t("pve.nw.f.mtuHelp"), placeholder: "1500", mono: true, numeric: true })}
          {text("comment", t("pve.nw.f.comment"))}
        </div>
        <SwitchRow label={t("pve.nw.f.autostart")} help={t("pve.nw.f.autostartHelp")} checked={values.autostart} onCheckedChange={(autostart) => set({ autostart })} />
        {touches && !stuck ? (
          <Alert variant="warning" role="note">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription className="flex flex-col gap-3">
              <p>{t(known ? "pve.nw.touches" : "pve.nw.maybeTouches", { node: values.node })}</p>
              <div className="text-ink">
                <SwitchRow label={t("pve.nw.allow")} help={t("pve.nw.allowHelp")} checked={values.allow} onCheckedChange={(allow) => set({ allow })} />
              </div>
            </AlertDescription>
          </Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
