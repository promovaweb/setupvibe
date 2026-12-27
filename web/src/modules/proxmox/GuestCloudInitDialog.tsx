/**
 * Cloud-init of a VM (spec 0097, T033): the user, the public keys, the address
 * of each network card, the DNS and the upgrade of the packages. It opens with
 * the present values, waits for a difference and sends only it; the list of
 * keys goes whole, as Proxmox replaces it. No field takes a password: a stored
 * one can only be taken out. Each generated part may give its place to a file
 * of the node (spec 0104).
 */
import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ListChecks, TriangleAlert } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { api } from "../../lib/api.ts";
import type { ProxmoxCloudInit, ProxmoxGuestDetail, ProxmoxSnippetsData } from "../../lib/types.ts";
import { ADDRESS_MODES, MODE_LABELS, cloudInitSetRequest, cloudInitValues, setLines, validateCloudInit, validKeys, type AddressMode, type AddressValues, type CloudInitValues, type Family } from "./cloudinit.ts";
import { PART_LABELS, PARTS } from "./files.ts";
import { focusField, taskLines } from "./model.ts";
import { useNodeRead } from "./useNodeRead.ts";
import { usePlannedForm } from "./usePlannedForm.ts";

interface GuestCloudInitDialogProps {
  connection: string;
  guest: Pick<ProxmoxGuestDetail, "vmid" | "name" | "status" | "node">;
  cloudInit: ProxmoxCloudInit;
  onClose(changed: boolean): void;
  /** Values the form opens with, over the present ones. */
  initial?: Partial<CloudInitValues>;
  /** The files of cloud-init of the node. */
  loadSnippets?(connection: string, node: string): Promise<ProxmoxSnippetsData>;
}

const FAMILIES = [["v4", "IPv4"], ["v6", "IPv6"]] as const;
const SAMPLES: Record<Family, { address: string; gateway: string }> = { v4: { address: "192.168.1.20/24", gateway: "192.168.1.1" }, v6: { address: "2001:db8::20/64", gateway: "2001:db8::1" } };

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 rounded-md border border-rule px-3 pt-1 pb-3">
      <legend className="px-1 text-sm font-medium">{title}</legend>
      <div className="flex flex-col gap-3">{children}</div>
    </fieldset>
  );
}

export function GuestCloudInitDialog({ connection, guest, cloudInit, onClose, initial, loadSnippets = api.proxmoxSnippets }: GuestCloudInitDialogProps) {
  const { t } = useI18n();
  const formId = useId();
  const { vmid, name, status } = guest;
  const before = useMemo(() => cloudInitValues(cloudInit), [cloudInit]);
  const [values, setValues] = useState<CloudInitValues>(() => ({ ...before, ...initial }));
  // A field says what is wrong once it was left; the keys, which are pasted, say it at once.
  const files = useNodeRead(connection, guest.node, () => loadSnippets(connection, guest.node));
  const volumes = files.value?.snippets.map((entry) => entry.volume) ?? [];
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set(["keys"]));
  const { planned, setPlanned, leave, settle } = usePlannedForm<CloudInitValues>(onClose);
  const errors = validateCloudInit(before, values);
  const ready = !Object.keys(errors).length && cloudInitSetRequest(connection, vmid, before, values) !== undefined;
  const title = t("pve.ci.of", { name });
  const warning = [...(status === "stopped" ? [] : [t("pve.ci.nextStart")]), ...(cloudInit.drive ? [] : [t("pve.ci.noDriveBody")])].join(" ") || undefined;

  const ask = useMemo<OperationAsk | undefined>(() => {
    const request = planned && cloudInitSetRequest(connection, vmid, before, planned);
    return request && { title, request, warning, done: t("pve.ci.done"), summary: (view) => [...setLines(view, t), ...taskLines(view, t)] };
  }, [planned, connection, vmid, before, title, warning, t]);
  const editing = !ask;
  useEffect(() => {
    if (editing) focusField(document.getElementById(formId), "user");
  }, [editing, formId]);

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={settle} />
      </div>
    );
  }

  const set = (change: Partial<CloudInitValues>) => setValues((current) => ({ ...current, ...change }));
  const setAddress = (net: string, family: Family, change: Partial<AddressValues>) =>
    setValues((current) => ({ ...current, cards: { ...current.cards, [net]: { ...current.cards[net]!, [family]: { ...current.cards[net]![family], ...change } } } }));
  const message = (field: string) => (errors[field] && left.has(field) ? t(errors[field].key, errors[field].values) : undefined);
  const text = (field: string, label: string, value: string, onChange: (value: string) => void, more: { help?: string; placeholder?: string; mono?: boolean } = {}) => (
    <Field label={label} help={more.help} reserve={more.help !== undefined} error={message(field)} className="min-w-0">
      {(tie) => (
        <Input {...tie} name={field} className={more.mono ? "num" : undefined} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={more.placeholder} value={value} onChange={(event) => onChange(event.target.value)} onBlur={() => setLeft((current) => new Set(current).add(field))} />
      )}
    </Field>
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready) setPlanned(values);
  };
  const lost = cloudInit.sshKeys.filter(({ key }) => key === null).length;
  const valid = validKeys(values.keys);
  return (
    <Dialog
      variant="wide"
      title={title}
      onClose={leave}
      footer={
        <>
          <Button onClick={leave}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" disabled={!ready}>
            <ListChecks size={16} aria-hidden="true" />
            {t("pve.update")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-3">
        {text("user", t("pve.ci.user"), values.user, (user) => set({ user }), { help: t("pve.ci.userHelp") })}
        {lost ? (
          <Alert variant="warning" role="note">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{t("pve.ci.lostKey", { n: lost })}</AlertDescription>
          </Alert>
        ) : null}
        <Field
          label={t("pve.ci.keys")}
          help={t("pve.ci.keysHelp")}
          error={message("keys")}
          aside={
            <span aria-live="polite" className="text-sm text-ink-2">
              {t(valid ? "pve.ci.valid" : "pve.ci.validNone", { n: valid })}
            </span>
          }
        >
          {(tie) => (
            <textarea
              {...tie}
              name="keys"
              rows={5}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={values.keys}
              onChange={(event) => set({ keys: event.target.value })}
              className="w-full min-w-0 rounded-md border border-rule-strong bg-paper px-3 py-2 font-mono text-sm break-all text-ink outline-2 -outline-offset-2 outline-transparent hover:bg-paper-2 focus-visible:outline-focus aria-invalid:border-error"
            />
          )}
        </Field>
        {cloudInit.networks.length ? (
          cloudInit.networks.map(({ net, bridge }) => (
            <Group key={net} title={bridge ? t("pve.ci.card", { net, bridge }) : net}>
              {FAMILIES.map(([family, label]) => {
                const { mode, address, gateway } = values.cards[net]![family];
                const field = `${net}.${family}`;
                return (
                  <div key={family} className="grid gap-x-3 gap-y-3 sm:grid-cols-[11rem_minmax(0,4fr)_minmax(0,3fr)]">
                    <Field label={label} reserve={false}>
                      {(tie) => (
                        <Select {...tie} name={`${field}.mode`} value={mode} onChange={(event) => setAddress(net, family, { mode: event.target.value as AddressMode })}>
                          {ADDRESS_MODES[family].map((option) => (
                            <option key={option} value={option}>
                              {t(MODE_LABELS[option])}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                    {mode === "fixed" ? (
                      <>
                        {text(`${field}.address`, t("pve.ci.address", { family: label }), address, (next) => setAddress(net, family, { address: next }), { placeholder: SAMPLES[family].address, mono: true })}
                        {text(`${field}.gateway`, t("pve.ci.gateway", { family: label }), gateway, (next) => setAddress(net, family, { gateway: next }), { placeholder: SAMPLES[family].gateway, mono: true })}
                      </>
                    ) : null}
                  </div>
                );
              })}
            </Group>
          ))
        ) : (
          <Group title={t("pve.cr.g.network")}>
            <p className="text-sm text-ink-2">{t("pve.ci.noCards")}</p>
          </Group>
        )}
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          {text("nameserver", t("pve.ci.nameserver"), values.nameserver, (nameserver) => set({ nameserver }), { help: t("pve.ci.nameserverHelp"), mono: true })}
          {text("searchdomain", t("pve.ci.searchdomain"), values.searchdomain, (searchdomain) => set({ searchdomain }), { help: t("pve.ci.searchdomainHelp") })}
        </div>
        <Group title={t("pve.fl.own")}>
          <p className="text-sm text-ink-2">{t(files.failed ? "pve.fl.ownError" : files.value && !volumes.length ? "pve.fl.ownEmpty" : "pve.fl.ownHelp")}</p>
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            {PARTS.map((part) => {
              const present = before.custom[part];
              // The present file stays as a choice, also when the node does not have it any more.
              const known = !present || volumes.includes(present);
              return (
                <Field key={part} label={t(PART_LABELS[part])} reserve={false} className="min-w-0">
                  {(tie) => (
                    <Select {...tie} name={`custom.${part}`} value={values.custom[part]} onChange={(event) => set({ custom: { ...values.custom, [part]: event.target.value } })}>
                      <option value="">{t("pve.fl.ownNone")}</option>
                      {known ? null : <option value={present}>{files.value ? t("pve.fl.ownGone", { volume: present }) : present}</option>}
                      {volumes.map((volume) => (
                        <option key={volume} value={volume}>
                          {volume}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              );
            })}
          </div>
          {values.custom.user && values.custom.user !== before.custom.user ? (
            <Alert variant="warning" role="note">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>{t("pve.fl.ownWarn")}</AlertDescription>
            </Alert>
          ) : null}
        </Group>
        <SwitchRow label={t("pve.ci.upgradeFirst")} help={t("pve.ci.upgradeHelp")} checked={values.upgrade} onCheckedChange={(upgrade) => set({ upgrade })} />
        {cloudInit.passwordSet ? <SwitchRow label={t("pve.ci.clearPassword")} help={t("pve.ci.clearPasswordHelp")} checked={values.clearPassword} onCheckedChange={(clearPassword) => set({ clearPassword })} /> : null}
      </form>
    </Dialog>
  );
}
