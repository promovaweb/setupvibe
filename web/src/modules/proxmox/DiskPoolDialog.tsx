/**
 * Form of a new pool (spec 0105, T030): the kind, the node, the name and the
 * disks, of which only the ones without use are offered, each with its model,
 * serial number and size. ZFS takes many, with a level that says how many it
 * needs and an estimate of the usable size that follows the choice.
 */
import { useId, useRef, useState, type FormEvent } from "react";
import { ChevronDown, ListChecks } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxDisk, ProxmoxDiskPool } from "../../lib/types.ts";
import { Section } from "./AccessForm.tsx";
import { ASHIFTS, COMPRESSIONS, estimateZfs, FILESYSTEMS, freeDisks, newPool, POOL_KINDS, poolCreateRequest, RAID_LEVELS, validatePool, type DiskPlaces, type DiskPlan, type PoolValues } from "./disks.ts";
import { DiskNotes, DiskOperation } from "./DiskOperation.tsx";
import { DiskPath, DiskWho, DiskWhoList, Health, Wear } from "./DiskParts.tsx";
import { RadioCards } from "./RadioCards.tsx";
import { ToggleList } from "./ToggleList.tsx";

export function PoolCreationBody({ plan }: { plan: DiskPlan }) {
  const { t, language } = useI18n();
  const disks = plan.disks ?? [];
  return (
    <>
      <DiskNotes first={[t("pve.dk.erases")]} plan={plan} check={disks} />
      <Section title={t("pve.dk.disks")}>
        <DiskWhoList disks={disks} />
      </Section>
      <Facts
        rows={[
          [t("pve.type"), plan.kind && t(`pve.dk.kind.${plan.kind}`)],
          [t("pve.node"), plan.node],
          ...(plan.raid ? [[t("pve.dk.level"), t(`pve.dk.level.${plan.raid}`)] as const] : []),
          ...(plan.estimatedBytes ? [[t("pve.dk.capacity"), <span className="num">{t("pve.dk.about", { size: bytes(plan.estimatedBytes, language) })}</span>] as const] : []),
          ...(plan.compression ? [[t("pve.dk.compression"), plan.compression === "on" || plan.compression === "off" ? t(`pve.dk.compression.${plan.compression}`) : plan.compression] as const] : []),
          ...(plan.ashift ? [[t("pve.dk.ashift"), <span className="num">{plan.ashift}</span>] as const] : []),
          ...(plan.filesystem ? [[t("pve.dk.filesystem"), plan.filesystem] as const] : []),
          ...(plan.mountPoint ? [[t("pve.dk.mountPoint"), <DiskPath>{plan.mountPoint}</DiskPath>] as const] : []),
          [t("pve.dk.storage"), plan.addStorage ? t("pve.dk.registered", { name: plan.name ?? "", node: plan.node }) : t("pve.dk.notRegistered")],
        ]}
      />
    </>
  );
}

interface DiskPoolDialogProps {
  connection: string;
  places: DiskPlaces;
  disks: readonly ProxmoxDisk[];
  /** Pools of the server, for the names in use. */
  pools: readonly ProxmoxDiskPool[];
  onClose(changed: boolean): void;
  /** Values the form opens with, over the ones it starts from. */
  initial?: Partial<PoolValues>;
}

export function DiskPoolDialog({ connection, places, disks, pools, onClose, initial }: DiskPoolDialogProps) {
  const { t, language } = useI18n();
  const formId = useId();
  const nodes = places.nodes.filter((node) => node.status === "online" || disks.some((disk) => disk.node === node.name)).map((node) => node.name);
  const [values, setValues] = useState<PoolValues>(() => ({ ...newPool(nodes.find((node) => freeDisks(disks, node).length) ?? nodes[0] ?? ""), ...initial }));
  // A field says what is wrong once it was left; the level, once a disk or a level was chosen.
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set(initial ? ["name", "raid"] : []));
  const [planned, setPlanned] = useState<PoolValues>();
  const ran = useRef(false);

  const { node, kind } = values;
  const zfs = kind === "zfs";
  const free = freeDisks(disks, node);
  const chosen = (from: PoolValues) => from.devices.flatMap((path) => free.find((disk) => disk.path === path) ?? []);
  const taken = [...places.storage.map((storage) => storage.name), ...pools.flatMap((pool) => [...(pool.node === node ? [pool.name, pool.volumeGroup ?? ""] : []), ...(pool.storages ?? []).map((storage) => storage.name)])];
  const errors = validatePool(values, taken, t);
  const title = t("pve.dk.new");

  if (planned) {
    return (
      <DiskOperation
        title={t("pve.dk.t.create", { name: planned.name })}
        request={poolCreateRequest(connection, planned, chosen(planned))}
        body={(plan) => <PoolCreationBody plan={plan} />}
        done={t("pve.dk.done.create", { name: planned.name })}
        onEnd={(end) => {
          if (end === "done") return onClose(true);
          ran.current ||= end === "failed";
          setPlanned(undefined);
        }}
      />
    );
  }

  const set = (change: Partial<PoolValues>, field?: string) => {
    setValues((current) => ({ ...current, ...change }));
    if (field) setLeft((current) => new Set(current).add(field));
  };
  const message = (field: "name" | "raid") => (errors[field] && left.has(field) ? t(errors[field].key, errors[field].values) : undefined);
  const leave = () => onClose(ran.current);
  const ready = free.length > 0 && !Object.keys(errors).length;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready) setPlanned(values);
  };

  const picked = chosen(values);
  const estimate = zfs ? estimateZfs(values.raid, picked.map((disk) => disk.sizeBytes)) : null;
  const total = picked.reduce((sum, disk) => sum + (disk.sizeBytes ?? 0), 0);
  const pairs = zfs && values.raid === "raid10" && picked.length >= 4 && picked.length % 2 === 0 ? picked.flatMap((disk, index) => (index % 2 ? [`${picked[index - 1]!.path} + ${disk.path}`] : [])).join(", ") : undefined;
  const spoken = (disk: ProxmoxDisk) => [disk.path, disk.model ?? t("pve.dk.noModel"), disk.serial ? t("pve.dk.serialShort", { serial: disk.serial }) : t("pve.dk.noSerial"), disk.sizeBytes === null ? "" : bytes(disk.sizeBytes, language), disk.healthy === false ? `${t("pve.dk.health")}: ${t("pve.dk.bad")}` : ""].filter(Boolean).join(", ");
  const state = (disk: ProxmoxDisk) =>
    disk.healthy === false || disk.wearoutUsedPercent !== null ? (
      <span className="mt-1 flex flex-wrap gap-1.5">
        {disk.healthy === false ? <Health healthy={false} /> : null}
        {disk.wearoutUsedPercent === null ? null : <Wear disk={disk} />}
      </span>
    ) : null;

  return (
    <Dialog
      variant="wide"
      title={title}
      onClose={leave}
      footer={
        <>
          <Button onClick={leave}>{t(free.length ? "op.cancel" : "op.close")}</Button>
          {free.length ? (
            <Button type="submit" form={formId} variant="primary" disabled={!ready}>
              <ListChecks size={16} aria-hidden="true" />
              {t("pve.f.plan")}
            </Button>
          ) : null}
        </>
      }
    >
      <form id={formId} noValidate autoComplete="off" onSubmit={submit} className="flex flex-col gap-4">
        {nodes.length > 1 ? (
          <Field label={t("pve.node")} reserve={false} className="min-w-0">
            {(tie) => (
              <Select {...tie} value={node} onChange={(event) => set({ node: event.target.value, devices: [] })}>
                {nodes.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : null}
        {!free.length ? (
          <EmptyNote icon={conceptIcon("disk")} title={t("pve.dk.noneFree", { node })} body={t("pve.dk.noneFreeBody")} />
        ) : (
          <>
            <RadioCards
              pairs
              label={t("pve.dk.kind")}
              value={kind}
              options={POOL_KINDS.map((value) => ({ value, label: t(`pve.dk.kind.${value}`), help: t(`pve.dk.kindHelp.${value}`) }))}
              // Only ZFS takes more than one disk.
              onChange={(next) => set({ kind: next, devices: next === "zfs" ? values.devices : values.devices.slice(0, 1) })}
            />
            <Field label={t("pve.dk.name")} help={t("pve.dk.nameHelp")} error={message("name")} className="min-w-0">
              {(tie) => <Input {...tie} name="name" autoComplete="off" autoCapitalize="none" spellCheck={false} value={values.name} onChange={(event) => set({ name: event.target.value })} onBlur={() => set({}, "name")} />}
            </Field>
            {zfs ? (
              <>
                <ToggleList
                  label={t("pve.dk.pickMany")}
                  help={t("pve.dk.pickHelp")}
                  aside={t("pve.dk.picked", { n: picked.length, m: free.length })}
                  options={free.map((disk) => ({
                    value: disk.path,
                    label: spoken(disk),
                    content: (
                      <span className="flex min-w-0 flex-col">
                        <span className="font-medium">
                          <DiskPath>{disk.path}</DiskPath>
                        </span>
                        <DiskWho disk={disk} />
                        {state(disk)}
                      </span>
                    ),
                  }))}
                  value={values.devices}
                  onToggle={(path, on) => set({ devices: on ? [...values.devices, path] : values.devices.filter((entry) => entry !== path) }, "raid")}
                />
                <RadioCards pairs label={t("pve.dk.level")} error={message("raid")} help={pairs && t("pve.dk.pairs", { pairs })} value={values.raid} options={RAID_LEVELS.map((value) => ({ value, label: t(`pve.dk.level.${value}`), help: t(`pve.dk.levelHelp.${value}`) }))} onChange={(raid) => set({ raid }, "raid")} />
                {estimate === null ? null : (
                  <div aria-live="polite" className="flex flex-col gap-1.5">
                    <MeterRow bare label={t("pve.dk.estimate")} value={t("pve.dk.estimateOf", { size: bytes(estimate, language), total: bytes(total, language) })} percent={(estimate / total) * 100} tone="accent" />
                    <p className="text-sm text-ink-2">{t("pve.dk.estimateHelp")}</p>
                  </div>
                )}
              </>
            ) : (
              <RadioCards
                label={t("pve.dk.pick")}
                help={t("pve.dk.pickHelp")}
                value={values.devices[0] ?? ""}
                options={free.map((disk) => ({
                  value: disk.path,
                  label: <DiskPath>{disk.path}</DiskPath>,
                  help: (
                    <>
                      <DiskWho disk={disk} />
                      {state(disk)}
                    </>
                  ),
                }))}
                onChange={(path) => set({ devices: [path] }, "raid")}
              />
            )}
            {kind === "directory" ? (
              <Field label={t("pve.dk.filesystem")} reserve={false} className="min-w-0">
                {(tie) => (
                  <Select {...tie} value={values.filesystem} onChange={(event) => set({ filesystem: event.target.value })}>
                    {FILESYSTEMS.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            ) : null}
            <SwitchRow label={t("pve.dk.register")} help={t("pve.dk.registerHelp")} checked={values.addStorage} onCheckedChange={(addStorage) => set({ addStorage })} />
            {zfs ? (
              <details className="group text-sm" open={values.compression !== "on" || values.ashift !== 12 || undefined}>
                <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-sm font-medium text-ink-2 transition-colors duration-(--dur-micro) hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
                  {t("pve.dk.advanced")}
                  <ChevronDown size={15} aria-hidden="true" className="transition-transform duration-(--dur-short) ease-out group-open:rotate-180" />
                </summary>
                <div className="grid gap-x-4 gap-y-3 pt-3 sm:grid-cols-2">
                  <Field label={t("pve.dk.compression")} className="min-w-0">
                    {(tie) => (
                      <Select {...tie} value={values.compression} onChange={(event) => set({ compression: event.target.value })}>
                        {COMPRESSIONS.map((name) => (
                          <option key={name} value={name}>
                            {name === "on" || name === "off" ? t(`pve.dk.compression.${name}`) : name}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <Field label={t("pve.dk.ashift")} help={t("pve.dk.ashiftHelp")} className="min-w-0">
                    {(tie) => (
                      <Select {...tie} value={values.ashift} onChange={(event) => set({ ashift: Number(event.target.value) })}>
                        {ASHIFTS.map((n) => (
                          <option key={n} value={n}>
                            {t("pve.dk.ashiftSize", { n, size: bytes(2 ** n, language) })}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                </div>
              </details>
            ) : null}
          </>
        )}
      </form>
    </Dialog>
  );
}
