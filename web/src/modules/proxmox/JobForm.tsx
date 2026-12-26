/**
 * Form of a backup job (spec 0093, T037 and T038): when it runs, where the
 * copies go, which machines it takes, how they are copied and how many are
 * kept, with the rules of the command. With `job` it opens with the present
 * values and sends only what changed. The form leads to the plan; leaving the
 * plan without running it brings the form back as it was.
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { ListChecks, TriangleAlert } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { Segmented } from "../../components/ui/misc.tsx";
import { Switch, SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { OperationRequest, ProxmoxBackupJob } from "../../lib/types.ts";
import { BACKUP_COMPRESSIONS, BACKUP_MODES, focusField, jobCreateRequest, jobStorages, jobUpdateRequest, jobValues, KEEP_RULES, scheduleText, taskData, taskLines, validateJob, type JobErrors, type JobValues, type Places } from "./model.ts";
import { Meta } from "./Meta.tsx";
import { RadioCards } from "./RadioCards.tsx";

/** Ready schedules, each with the event Proxmox reads. */
const PRESETS = [
  ["daily", "02:00"],
  ["workdays", "mon..fri 02:00"],
  ["weekly", "sat 02:00"],
] as const;

/** From how many machines on the list gets a filter. */
const FILTER_FROM = 9;

interface JobFormProps {
  connection: string;
  /** The server as the page read it: guests, nodes and storages. */
  places: Places;
  /** The job to change; without it, the form creates one. */
  job?: ProxmoxBackupJob;
  onClose(changed: boolean): void;
  /** Values a new job opens with, such as the machines without a backup. */
  initial?: Partial<JobValues>;
}

interface PickerProps {
  label: string;
  help: string;
  error?: string;
  guests: ReadonlyArray<{ vmid: number; name: string; node: string | null }>;
  chosen: readonly number[];
  onChange(next: number[]): void;
}

/** The machines of the server, each with its switch. */
function GuestPicker({ label, help, error, guests, chosen, onChange }: PickerProps) {
  const { t } = useI18n();
  const id = useId();
  const [filter, setFilter] = useState("");
  const words = filter.trim().toLowerCase();
  const shown = guests.filter((guest) => !words || guest.name.toLowerCase().includes(words) || String(guest.vmid).includes(words));
  return (
    <div role="group" aria-label={label} aria-describedby={id} data-job-guests="" className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium">{label}</span>
        <span className="num text-sm text-ink-2">{t("grid.count", { n: chosen.length, m: guests.length })}</span>
      </div>
      {guests.length >= FILTER_FROM ? <Input type="search" aria-label={t("pve.filter.text")} placeholder={t("pve.filter.text")} value={filter} onChange={(event) => setFilter(event.target.value)} /> : null}
      <ul className={`relative max-h-60 overflow-y-auto rounded-md border ${error ? "border-error" : "border-rule-strong"}`}>
        {shown.map((guest) => (
          <li key={guest.vmid} className="relative border-b border-rule last:border-b-0">
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm transition-colors duration-(--dur-micro) hover:bg-well pointer-coarse:min-h-11">
              <Switch
                size="sm"
                aria-label={guest.name ? `${guest.name} (${guest.vmid})` : String(guest.vmid)}
                checked={chosen.includes(guest.vmid)}
                onCheckedChange={(on) => onChange(on ? [...chosen, guest.vmid] : chosen.filter((vmid) => vmid !== guest.vmid))}
              />
              <span className="min-w-0 flex-1 break-words">{guest.name || t("pve.jb.missing")}</span>
              <Meta className="shrink-0 text-ink-2" items={[guest.node, <span className="num">{guest.vmid}</span>]} />
            </label>
          </li>
        ))}
        {shown.length ? null : <li className="px-3 py-2 text-sm text-ink-2">{t(guests.length ? "pve.noMatch" : "pve.noGuests")}</li>}
      </ul>
      <p id={id} className={`min-h-5 text-sm leading-5 ${error ? "text-error" : "text-ink-2"}`}>
        {error ?? help}
      </p>
    </div>
  );
}

export function JobForm({ connection, places, job, onClose, initial }: JobFormProps) {
  const { t } = useI18n();
  const formId = useId();
  const [before] = useState<JobValues>(() => jobValues(job));
  const [values, setValues] = useState<JobValues>(() => ({ ...before, ...initial }));
  const [errors, setErrors] = useState<JobErrors>({});
  const [planned, setPlanned] = useState<{ request: OperationRequest; storage: string; warning?: string }>();

  const usable = jobStorages(places.storage, values.node);
  // The storage of the job stays on the list even while it is off, until the person picks another one or another node.
  const lost = job?.storage && values.node === before.node && !usable.some((entry) => entry.name === job.storage) ? job.storage : undefined;
  const storages: Array<{ name: string; type: string }> = lost ? [...usable, { name: lost, type: places.storage.find((entry) => entry.name === lost)?.type ?? "" }] : usable;
  // The only storage is already the answer of a new job.
  const storage = storages.find((entry) => entry.name === values.storage) ?? (!job && storages.length === 1 ? storages[0] : undefined);
  const compresses = storage?.type !== "pbs";
  // An id the job names and the server no longer has stays on the list, so it can be taken out.
  const guests = useMemo(() => {
    const known = places.guests.map(({ vmid, name, node }) => ({ vmid, name, node: node as string | null }));
    const missing = [...before.vmids, ...before.exclude, ...(initial?.vmids ?? [])].filter((vmid, index, all) => all.indexOf(vmid) === index && !known.some((guest) => guest.vmid === vmid));
    return [...known, ...missing.map((vmid) => ({ vmid, name: "", node: null }))];
  }, [places.guests, before, initial]);

  const set = (change: Partial<JobValues>) => {
    setValues((current) => ({ ...current, ...change }));
    const touched = new Set<string>(Object.keys(change).flatMap((field) => (field === "vmids" || field === "exclude" || field === "pick" ? ["guests", "pool"] : field === "retention" ? ["keep"] : field === "node" ? ["storage"] : [field])));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !touched.has(field))));
  };
  const final: JobValues = { ...values, storage: storage?.name ?? "" };
  const found = validateJob(final, storages);
  if (job) {
    // What the job already is and was not touched is no reason to refuse another change.
    if (!final.storage && !before.storage) delete found.storage;
    if (before.retention === "rules" && KEEP_RULES.every((rule) => values.keep[rule] === before.keep[rule])) delete found.keep;
  }
  const request = job ? jobUpdateRequest(connection, job.id, before, final, compresses) : jobCreateRequest(connection, final, compresses);
  const changed = !job || request !== undefined || Object.keys(found).length > 0;

  const prunes = final.retention === "rules" && (!job || Object.keys(request?.options ?? {}).some((option) => option.startsWith("keep-")));
  const warning = [
    final.mode === "stop" && final.mode !== (job && before.mode) ? t("pve.jb.stopWarn") : "",
    prunes ? t("pve.jb.pruneWarn") : "",
    job && final.retention === "storage" && before.retention !== "storage" ? t("pve.jb.storageWarn") : "",
    job && before.enabled && !final.enabled ? t("pve.jb.offWarn") : "",
  ].filter(Boolean).join(" ");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    setErrors(found);
    const first = (["schedule", "storage", "guests", "pool", "keep"] as const).find((field) => found[field]);
    if (first === "guests") return form.querySelector<HTMLElement>("[data-job-guests] [role=switch]")?.focus();
    if (first) return focusField(form, first === "keep" ? "keep-last" : first);
    if (request) setPlanned({ request, storage: final.storage, warning: warning || undefined });
  };

  const ask = useMemo<OperationAsk | undefined>(() => {
    if (!planned) return undefined;
    return {
      title: job ? t("pve.jb.update") : t("pve.jb.createPlan", { storage: planned.storage }),
      request: planned.request,
      warning: planned.warning,
      done: t(job ? "pve.jb.updated" : "pve.jb.created"),
      summary: (view) => {
        const id = taskData(view)?.id;
        return [...(id ? [`ID: ${id}`] : []), ...taskLines(view, t)];
      },
    };
  }, [planned, job, t]);

  // The form is taller than its dialog, which would give the first focus to the box that scrolls.
  const editing = !ask;
  useEffect(() => {
    if (editing) focusField(document.getElementById(formId), "schedule");
  }, [editing, formId]);

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={(done) => (done ? onClose(true) : setPlanned(undefined))} />
      </div>
    );
  }
  const read = scheduleText(values.schedule, t);
  const message = (field: keyof JobErrors) => (errors[field] ? t(errors[field]) : undefined);
  const several = (text: string | null | undefined) => Boolean(text?.trim().includes("\n"));
  return (
    <Dialog
      variant="wide"
      title={t(job ? "pve.jb.edit" : "pve.jb.create")}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" disabled={!changed}>
            <ListChecks size={16} aria-hidden="true" />
            {t(job ? "pve.update" : "pve.f.plan")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Field label={t("pve.jb.schedule")} help={values.schedule.trim() && read !== values.schedule.trim() ? t("pve.jb.reads", { when: read }) : t("pve.jb.scheduleHelp")} error={message("schedule")}>
            {(tie) => <Input {...tie} name="schedule" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={128} placeholder="mon..fri 02:00" value={values.schedule} onChange={(event) => set({ schedule: event.target.value })} />}
          </Field>
          <div role="group" aria-label={t("pve.jb.presets")} className="flex flex-wrap gap-2 pt-1 pb-2">
            {PRESETS.map(([name, event]) => (
              <Button key={name} aria-pressed={values.schedule.trim() === event} className="px-3 aria-pressed:border-accent-fill aria-pressed:bg-accent-soft pointer-coarse:h-11" onClick={() => set({ schedule: event })}>
                {t(`pve.jb.preset.${name}`)}
              </Button>
            ))}
          </div>
        </div>
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Field label={t("pve.storage")} help={t(!storages.length ? "pve.e.jobNoStorage" : "pve.jb.storageHelp")} error={message("storage")}>
            {(tie) => (
              <Select {...tie} name="storage" value={storage?.name ?? ""} onChange={(event) => set({ storage: event.target.value })}>
                {storage && storages.length === 1 ? null : <option value="">{t("pve.choose")}</option>}
                {storages.map((entry) => (
                  <option key={entry.name} value={entry.name}>
                    {entry.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t("pve.node")} help={t("pve.jb.nodeHelp")}>
            {(tie) => (
              <Select {...tie} value={values.node} onChange={(event) => set({ node: event.target.value })}>
                <option value="">{t("pve.jb.anyNode")}</option>
                {[...new Set([...places.nodes.map((node) => node.name), ...(before.node ? [before.node] : [])])].map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <span aria-hidden="true" className="text-sm font-medium">
              {t("pve.jb.which")}
            </span>
            <Segmented label={t("pve.jb.which")} value={values.pick} onChange={(pick) => set({ pick })} options={[{ value: "vmid", label: t("pve.jb.pick.vmid") }, { value: "all", label: t("pve.jb.pick.all") }, { value: "pool", label: t("pve.jb.pick.pool") }]} />
          </div>
          {values.pick === "vmid" ? <GuestPicker key="vmid" label={t("pve.jb.machines")} help={t("pve.jb.machinesHelp")} error={message("guests")} guests={guests} chosen={values.vmids} onChange={(vmids) => set({ vmids })} /> : null}
          {values.pick === "all" ? <GuestPicker key="all" label={t("pve.jb.exceptions")} help={t("pve.jb.exceptionsHelp")} error={message("guests")} guests={guests} chosen={values.exclude} onChange={(exclude) => set({ exclude })} /> : null}
          {values.pick === "pool" ? (
            <Field label={t("pve.jb.poolName")} help={t("pve.jb.poolHelp")} error={message("pool")}>
              {(tie) => <Input {...tie} name="pool" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={256} value={values.pool} onChange={(event) => set({ pool: event.target.value })} />}
            </Field>
          ) : null}
        </div>
        <RadioCards label={t("pve.bk.mode")} value={values.mode} onChange={(mode) => set({ mode })} options={BACKUP_MODES.map((mode) => ({ value: mode as string, label: t(`pve.bk.mode.${mode}`), help: t(`pve.bk.mode.${mode}Help`) }))} />
        {compresses ? (
          <Field label={t("pve.bk.compress")} help={t("pve.bk.compressHelp")}>
            {(tie) => (
              <Select {...tie} value={values.compress} onChange={(event) => set({ compress: event.target.value })}>
                {before.compress ? null : <option value="">{t("pve.jb.compressUnset")}</option>}
                {BACKUP_COMPRESSIONS.map((compress) => (
                  <option key={compress} value={compress}>
                    {t(`pve.bk.compress.${compress}`)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : (
          <p role="status" className="pb-2 text-sm text-ink-2">
            {t("pve.bk.compressPbs")}
          </p>
        )}
        <Field label={t("pve.jb.retention")} help={t(`pve.jb.retention.${values.retention}Help`)}>
          {(tie) => (
            <Select {...tie} value={values.retention} onChange={(event) => set({ retention: event.target.value as JobValues["retention"] })}>
              {(["storage", "all", "rules"] as const).map((kind) => (
                <option key={kind} value={kind}>
                  {t(`pve.jb.retention.${kind}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {values.retention === "rules" ? (
          <div role="group" aria-label={t("pve.jb.quantities")} aria-describedby={`${formId}-keep`} className="flex flex-col gap-1.5">
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {KEEP_RULES.map((rule) => (
                <Field key={rule} reserve={false} label={t(`pve.jb.rule.${rule}`)}>
                  {(tie) => <Input {...tie} name={`keep-${rule}`} inputMode="numeric" autoComplete="off" maxLength={9} aria-invalid={errors.keep ? true : undefined} className="num" value={values.keep[rule]} onChange={(event) => set({ keep: { ...values.keep, [rule]: event.target.value } })} />}
                </Field>
              ))}
            </div>
            <p id={`${formId}-keep`} className={`min-h-5 text-sm leading-5 ${errors.keep ? "text-error" : "text-ink-2"}`}>
              {message("keep") ?? t("pve.jb.quantitiesHelp")}
            </p>
          </div>
        ) : null}
        <Field label={t("pve.jb.notes")} help={t(several(job?.notesTemplate) ? "pve.jb.linesHelp" : "pve.jb.notesHelp")}>
          {(tie) => <Input {...tie} autoComplete="off" maxLength={1024} value={values.notes} onChange={(event) => set({ notes: event.target.value })} />}
        </Field>
        <Field label={t("pve.jb.comment")} help={t(several(job?.comment) ? "pve.jb.linesHelp" : "pve.jb.commentHelp")}>
          {(tie) => <Input {...tie} autoComplete="off" maxLength={1024} value={values.comment} onChange={(event) => set({ comment: event.target.value })} />}
        </Field>
        <SwitchRow label={t("pve.jb.enabled")} help={t("pve.jb.enabledHelp")} checked={values.enabled} onCheckedChange={(enabled) => set({ enabled })} />
        {warning ? (
          <Alert variant="warning" role="status">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{warning}</AlertDescription>
          </Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
