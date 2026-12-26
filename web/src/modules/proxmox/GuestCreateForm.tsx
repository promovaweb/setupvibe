/**
 * Form of a new VM or container (spec 0094, T038), with the rules and the
 * defaults of the command. The images and the bridges are the ones of the
 * chosen node and are read again when it changes. A VM may go without an ISO;
 * a container needs a template, so without one the form is empty and says the
 * next step. There is no password: the way in is the public key or the
 * console of the node. The form leads to the plan; leaving the plan without
 * running it brings the form back as it was.
 */
import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { FileX, ListChecks, RefreshCw, TriangleAlert } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { ErrorNote, Segmented } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxBridgesData, ProxmoxConnection, ProxmoxImagesData } from "../../lib/types.ts";
import { cloneStorages, CREATE_FIELDS, CREATE_TYPE, createLines, createRequest, createValues, failureKey, failureKind, focusField, OS_TYPES, validateCreate, VM_FIRMWARES, type CreateErrors, type CreateField, type CreateKind, type CreateValues, type Places } from "./model.ts";

interface GuestCreateFormProps {
  kind: CreateKind;
  /** The servers that answer; with more than one, the form asks which. */
  servers: ReadonlyArray<Pick<ProxmoxConnection, "name"> & Places>;
  onClose(changed: boolean): void;
  /** Values the form opens with. */
  initial?: Partial<CreateValues>;
  loadImages?(connection: string, filter: { kind: "iso" | "template"; node: string }): Promise<ProxmoxImagesData>;
  loadBridges?(connection: string, node: string): Promise<ProxmoxBridgesData>;
}

/** Fields of one subject, under its title. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-3 border-t border-rule pt-4 first:border-t-0 first:pt-0">
      <h3 id={id} className="font-display text-base font-bold">
        {title}
      </h3>
      {children}
    </div>
  );
}

/** One read of a node that keeps why it failed; `value` is undefined until the read of this very node ends. */
function useNodeRead<T>(connection: string, node: string, load: () => Promise<T>) {
  const key = `${connection}/${node}`;
  const resource = useResource(async (): Promise<{ key: string; value?: T; cause?: unknown }> => {
    if (!node) return { key };
    try {
      return { key, value: await load() };
    } catch (cause) {
      return { key, cause };
    }
  }, [key]);
  const answer = !resource.loading && resource.data?.key === key ? resource.data : undefined;
  return { reading: !answer, value: answer?.value, failed: answer?.cause !== undefined, cause: answer?.cause, reload: resource.reload };
}

export function GuestCreateForm({ kind, servers, onClose, initial, loadImages = api.proxmoxImages, loadBridges = api.proxmoxBridges }: GuestCreateFormProps) {
  const { t } = useI18n();
  const formId = useId();
  const vm = kind === "vm";
  const type = CREATE_TYPE[kind];
  const firstNode = (server?: Places) => server?.nodes.find((node) => node.status === "online")?.name ?? "";
  const [serverName, setServerName] = useState(servers[0]?.name ?? "");
  const server = servers.find((entry) => entry.name === serverName);
  const [values, setValues] = useState<CreateValues>(() => ({ ...createValues(kind, firstNode(server)), ...initial }));
  const [errors, setErrors] = useState<CreateErrors>({});
  const [planned, setPlanned] = useState<{ connection: string; values: CreateValues }>();

  const nodes = (server?.nodes ?? []).filter((node) => node.status === "online");
  const images = useNodeRead(serverName, values.node, async () => (await loadImages(serverName, { kind: vm ? "iso" : "template", node: values.node })).images);
  const bridges = useNodeRead(serverName, values.node, async () => (await loadBridges(serverName, values.node)).bridges);
  const storages = cloneStorages(server?.storage ?? [], values.node, type);
  // The only one is already the answer; a choice that the node does not have is no longer one.
  const only = <T,>(list: readonly T[]) => (list.length === 1 ? list[0] : undefined);
  const storage = storages.find((name) => name === values.storage) ?? only(storages) ?? "";
  const bridge = (bridges.value?.find((entry) => entry.name === values.bridge) ?? only(bridges.value ?? []))?.name ?? "";
  const image = images.value?.find((entry) => entry.volume === values.image)?.volume ?? "";
  const final: CreateValues = { ...values, storage, bridge, image };
  const noTemplate = !vm && images.value?.length === 0;

  const set = (change: Partial<CreateValues>) => {
    setValues((current) => ({ ...current, ...change }));
    const touched = new Set<string>("node" in change ? ["node", "storage", "image", "bridge"] : Object.keys(change));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !touched.has(field))));
  };
  const moveTo = (name: string) => {
    setServerName(name);
    set({ node: firstNode(servers.find((entry) => entry.name === name)) });
    setErrors({});
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (images.reading || bridges.reading || noTemplate) return;
    const found = validateCreate(kind, final, (server?.guests ?? []).map((guest) => guest.vmid));
    setErrors(found);
    const first = CREATE_FIELDS.find((field) => found[field]);
    if (first) return focusField(event.currentTarget, first);
    setPlanned({ connection: serverName, values: final });
  };

  const ask = useMemo<OperationAsk | undefined>(() => {
    if (!planned) return undefined;
    const name = planned.values.name.trim();
    return {
      title: t("pve.cr.planTitle", { name }),
      request: createRequest(planned.connection, kind, planned.values),
      done: t(`pve.cr.done.${kind}`, { name }),
      summary: (view) => createLines(view, t),
    };
  }, [planned, kind, t]);

  // The form is taller than its dialog, which would give the first focus to the box that scrolls.
  const editing = !ask;
  useEffect(() => {
    if (editing) focusField(document.getElementById(formId), "name");
  }, [editing, formId]);

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={(done) => (done ? onClose(true) : setPlanned(undefined))} />
      </div>
    );
  }

  const message = (field: CreateField) => (errors[field] ? t(errors[field], { id: values.vmid.trim() }) : undefined);
  const text = (field: "name" | "vmid" | "cores" | "memory" | "swap" | "disk" | "ip" | "gateway" | "sshKey", label: string, help?: string, extra?: { numeric?: boolean; placeholder?: string }) => (
    <Field label={label} help={help} error={message(field)}>
      {(tie) => (
        <Input
          {...tie}
          name={field}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          inputMode={extra?.numeric ? "numeric" : undefined}
          className={extra?.numeric ? "num" : undefined}
          placeholder={extra?.placeholder}
          value={values[field]}
          onChange={(event) => set({ [field]: event.target.value })}
        />
      )}
    </Field>
  );
  const why = (cause: unknown) => {
    const key = failureKey(failureKind(cause));
    return `${t(key)} ${t(`${key}.fix`)}`;
  };
  const reading = t("pve.cr.reading");

  const nodeField = (
    <Field label={t("pve.node")} help={t(nodes.length ? "pve.cr.nodeHelp" : "pve.cr.noNode")} error={message("node")}>
      {(tie) => (
        <Select {...tie} name="node" value={values.node} onChange={(event) => set({ node: event.target.value })}>
          {values.node ? null : <option value="">{t("pve.choose")}</option>}
          {nodes.map((node) => (
            <option key={node.name} value={node.name}>
              {node.name}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
  const place = (
    <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
      {servers.length > 1 ? (
        <Field label={t("pve.server")}>
          {(tie) => (
            <Select {...tie} value={serverName} onChange={(event) => moveTo(event.target.value)}>
              {servers.map((entry) => (
                <option key={entry.name} value={entry.name}>
                  {entry.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ) : null}
      {nodeField}
    </div>
  );

  const imageLabel = t(vm ? "pve.cr.iso" : "pve.cr.template");
  const imageField = images.failed ? (
    <ErrorNote message={t(vm ? "pve.cr.isoError" : "pve.cr.templateError")} hint={why(images.cause)} retryLabel={t("app.retry")} onRetry={images.reload} className="py-2" />
  ) : (
    <Field label={imageLabel} help={images.reading ? undefined : vm ? t(images.value?.length ? "pve.cr.isoHelp" : "pve.cr.noIso") : t("pve.cr.templateHelp")} error={message("image")}>
      {(tie) => (
        <Select {...tie} name="image" aria-busy={images.reading || undefined} disabled={images.reading} value={image} onChange={(event) => set({ image: event.target.value })}>
          <option value="">{images.reading ? reading : t(vm ? "pve.cr.noMedia" : "pve.choose")}</option>
          {images.value?.map((entry) => (
            <option key={entry.volume} value={entry.volume}>
              {`${entry.name} (${entry.storage})`}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
  const bridgeField = bridges.failed ? (
    <ErrorNote message={t("pve.cr.bridgeError")} hint={why(bridges.cause)} retryLabel={t("app.retry")} onRetry={bridges.reload} className="py-2" />
  ) : (
    <Field label={t("pve.cr.bridge")} help={bridges.reading ? undefined : t(bridges.value?.length ? "pve.cr.bridgeHelp" : "pve.cr.noBridge")} error={message("bridge")}>
      {(tie) => (
        <Select {...tie} name="bridge" aria-busy={bridges.reading || undefined} disabled={bridges.reading} value={bridge} onChange={(event) => set({ bridge: event.target.value })}>
          {bridge ? null : <option value="">{bridges.reading ? reading : t("pve.choose")}</option>}
          {bridges.value?.map((entry) => {
            const about = entry.comment ?? entry.address;
            return (
              <option key={entry.name} value={entry.name}>
                {about ? `${entry.name} (${about})` : entry.name}
              </option>
            );
          })}
        </Select>
      )}
    </Field>
  );

  return (
    <Dialog
      variant="wide"
      title={t(`pve.cr.new.${kind}`)}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" disabled={images.reading || bridges.reading || noTemplate}>
            <ListChecks size={16} aria-hidden="true" />
            {t("pve.f.plan")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {noTemplate ? (
          <>
            {place}
            <EmptyNote
              icon={FileX}
              title={t("pve.cr.noTemplate")}
              body={t("pve.cr.noTemplateBody")}
              action={
                <Button onClick={images.reload}>
                  <RefreshCw size={16} aria-hidden="true" />
                  {t("pve.cr.readAgain")}
                </Button>
              }
            />
          </>
        ) : (
          <>
            <Group title={t("pve.cr.g.identity")}>
              {place}
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                {text("name", t("pve.f.name"), t("pve.cl.nameHelp"))}
                {text("vmid", t("pve.cl.id"), t("pve.cr.idHelp"), { numeric: true })}
              </div>
            </Group>
            <Group title={t("pve.cr.g.resources")}>
              <div className={`grid gap-x-4 gap-y-3 ${vm ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
                {text("cores", t("pve.coresLabel"), t("pve.cr.coresHelp"), { numeric: true })}
                {text("memory", t("pve.cr.memory"), t("pve.cr.memoryHelp"), { numeric: true })}
                {vm ? null : text("swap", t("pve.cr.swap"), t("pve.cr.swapHelp"), { numeric: true })}
              </div>
            </Group>
            <Group title={t("pve.cr.g.disk")}>
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                <Field label={t("pve.storage")} help={t(storages.length ? "pve.cr.storageHelp" : "pve.cr.noStorage")} error={message("storage")}>
                  {(tie) => (
                    <Select {...tie} name="storage" value={storage} onChange={(event) => set({ storage: event.target.value })}>
                      {storage ? null : <option value="">{t("pve.choose")}</option>}
                      {storages.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                {text("disk", t("pve.cr.size"), t("pve.cr.sizeHelp"), { numeric: true })}
              </div>
              {imageField}
              {vm && !images.reading && !image ? (
                <Alert variant="warning" role="status">
                  <TriangleAlert aria-hidden="true" />
                  <AlertDescription>{t("pve.cr.noMediaWarn")}</AlertDescription>
                </Alert>
              ) : null}
            </Group>
            <Group title={t("pve.cr.g.network")}>
              {bridgeField}
              {vm ? null : (
                <>
                  <div className="flex flex-col gap-1.5">
                    <span aria-hidden="true" className="text-sm font-medium">
                      {t("pve.cr.address")}
                    </span>
                    <Segmented label={t("pve.cr.address")} value={values.address} onChange={(address) => set({ address })} options={[{ value: "dhcp", label: "DHCP" }, { value: "fixed", label: t("pve.cr.fixed") }]} />
                  </div>
                  {values.address === "fixed" ? (
                    <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                      {text("ip", t("pve.cr.ip"), t("pve.cr.ipHelp"), { placeholder: "192.168.1.50/24" })}
                      {text("gateway", t("pve.cr.gateway"), t("pve.cr.gatewayHelp"), { placeholder: "192.168.1.1" })}
                    </div>
                  ) : null}
                  {text("sshKey", t("pve.cr.sshKey"), t("pve.cr.sshKeyHelp"), { placeholder: "ssh-ed25519 AAAA…" })}
                  <p className="text-sm text-ink-2">{t("pve.cr.access")}</p>
                </>
              )}
            </Group>
            <Group title={t("pve.cr.g.options")}>
              {vm ? (
                <>
                  <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                    <Field label={t("pve.cr.ostype")} help={t("pve.cr.ostypeHelp")}>
                      {(tie) => (
                        <Select {...tie} value={values.ostype} onChange={(event) => set({ ostype: event.target.value as CreateValues["ostype"] })}>
                          {OS_TYPES.map((ostype) => (
                            <option key={ostype} value={ostype}>
                              {t(`pve.cr.os.${ostype}`)}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                    <Field label={t("pve.cr.bios")} help={t(`pve.cr.bios.${values.bios}Help`)}>
                      {(tie) => (
                        <Select {...tie} value={values.bios} onChange={(event) => set({ bios: event.target.value as CreateValues["bios"] })}>
                          {VM_FIRMWARES.map((bios) => (
                            <option key={bios} value={bios}>
                              {t(`pve.cr.bios.${bios}`)}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  </div>
                  <SwitchRow label={t("pve.cr.agent")} help={t("pve.cr.agentHelp")} checked={values.agent} onCheckedChange={(agent) => set({ agent })} />
                </>
              ) : (
                <>
                  <SwitchRow label={t("pve.cr.privileged")} help={t("pve.cr.privilegedHelp")} checked={values.privileged} onCheckedChange={(privileged) => set({ privileged })} />
                  <SwitchRow label={t("pve.cr.nesting")} help={t("pve.cr.nestingHelp")} checked={values.nesting} onCheckedChange={(nesting) => set({ nesting })} />
                </>
              )}
              <SwitchRow label={t("pve.cr.onboot")} help={t("pve.cr.onbootHelp")} checked={values.onboot} onCheckedChange={(onboot) => set({ onboot })} />
              <SwitchRow label={t("pve.cr.start")} help={t("pve.cr.startHelp")} checked={values.start} onCheckedChange={(start) => set({ start })} />
            </Group>
          </>
        )}
      </form>
    </Dialog>
  );
}
