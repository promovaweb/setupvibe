/**
 * Template of a VM made from a disk image (spec 0104, T030): the form, the
 * plan with the steps of Proxmox and the end of each one. When it stops in the
 * middle, the VM stays on the server: the dialog says which steps were done,
 * and the commands that finish it or take it out.
 */
import { Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { useOperation } from "../../components/operation/useOperation.ts";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { api } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxBridgesData, ProxmoxImage } from "../../lib/types.ts";
import { FormDialog, Section, TextField, useAccessForm } from "./AccessForm.tsx";
import { stepText, templateRequest, templateResult, templateValues, validateTemplate, type StepState, type TemplateResult, type TemplateStep, type TemplateValues } from "./files.ts";
import { cloneStorages, planField, type Places } from "./model.ts";
import { StorageOperationView, type StoragePhase } from "./StorageOperation.tsx";
import { useNodeRead } from "./useNodeRead.ts";

type DiskImage = Pick<ProxmoxImage, "volume" | "name" | "node">;

interface ImageTemplateDialogProps {
  connection: string;
  image: DiskImage;
  places: Pick<Places, "guests" | "storage">;
  onClose(changed: boolean): void;
  loadBridges?(connection: string, node: string): Promise<ProxmoxBridgesData>;
  /** Values the form opens with. */
  initial?: Partial<TemplateValues>;
}

const TONES: Record<StepState, "ok" | "error" | "off"> = { done: "ok", failed: "error", "not-run": "off" };

export function TemplateSteps({ steps, plan }: { steps: readonly TemplateStep[]; plan: StepPlan }) {
  const { t } = useI18n();
  return (
    <Section title={t("pve.fl.steps")}>
      <ol className="flex flex-col gap-1.5">
        {steps.map((step, index) => (
          <li key={step.id} className="flex items-center gap-x-3">
            <span className="num w-4 text-ink-2">{index + 1}</span>
            <span className="min-w-0 flex-1">{stepText(step, plan, t)}</span>
            {step.state ? <StatusBadge tone={TONES[step.state] ?? "off"}>{t(`pve.fl.state.${step.state}`)}</StatusBadge> : null}
          </li>
        ))}
      </ol>
    </Section>
  );
}

type StepPlan = { vmid?: number; diskGiB?: number | null };

/** What the plan makes: the machine, its disk and the steps of Proxmox. */
export function TemplatePlanBody({ image, values, plan, imageBytes, steps }: { image: DiskImage; values: TemplateValues; plan: StepPlan; imageBytes?: number | null; steps?: readonly TemplateStep[] }) {
  const { t, language } = useI18n();
  return (
    <>
      <Facts
        stack
        rows={[
          [t("pve.fl.image"), <span className="font-mono">{image.volume}</span>],
          [t("pve.fl.vmid"), <span className="num">{plan.vmid}</span>],
          [t("pve.node"), image.node],
          [t("pve.fl.diskStorage"), values.storage],
          [t("pve.fl.diskSize"), plan.diskGiB || imageBytes ? <span className="num">{plan.diskGiB ? `${plan.diskGiB} GiB` : bytes(imageBytes!, language)}</span> : null],
          [t("pve.fl.memory"), <span className="num">{values.memory}</span>],
          [t("pve.fl.cores"), <span className="num">{values.cores}</span>],
          [t("pve.fl.bridge"), values.bridge],
        ]}
      />
      {steps?.length ? <TemplateSteps steps={steps} plan={plan} /> : null}
      <p className="text-sm text-ink-2">{t("pve.fl.templateNote")}</p>
    </>
  );
}

/** It stopped in the middle: what was done and the two ways out. */
export function TemplateStopped({ failure, steps, plan }: { failure: NonNullable<TemplateResult["failure"]>; steps?: readonly TemplateStep[]; plan: StepPlan }) {
  const { t } = useI18n();
  return (
    <>
      <p className="font-mono text-sm">{failure.message}</p>
      {steps?.length ? <TemplateSteps steps={steps} plan={plan} /> : null}
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{t("pve.fl.finish")}</p>
        {failure.finish.map((command) => (
          <div key={command} className="flex flex-col gap-1">
            {failure.finishNode && command.startsWith("qm ") ? <p className="text-sm text-ink-2">{t("pve.fl.finishNode", { node: failure.finishNode })}</p> : null}
            <CopyCommand command={command} />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{t("pve.fl.undo")}</p>
        <CopyCommand command={failure.remove} />
      </div>
    </>
  );
}

function TemplateRun({ connection, image, values, onEnd }: { connection: string; image: DiskImage; values: TemplateValues; onEnd(end: "back" | "failed" | "done"): void }) {
  const { t } = useI18n();
  const request = templateRequest(connection, image, values);
  const op = useOperation(request);
  const name = values.name.trim();
  const steps = planField(op.planned, "steps") as TemplateStep[] | undefined;
  const plan = { vmid: planField(op.planned, "vmid") as number | undefined, diskGiB: planField(op.planned, "diskGiB") as number | null | undefined };
  const result = templateResult(op.view);
  const vmid = result.vmid ?? plan.vmid;
  const succeeded = op.phase === "done" && op.view?.status === "succeeded";
  const phase: StoragePhase = op.phase === "starting" || op.phase === "running" ? "working" : op.phase === "done" ? (succeeded ? "done" : "failed") : op.phase;
  const ended = result.steps?.length ? <TemplateSteps steps={result.steps} plan={{ ...plan, vmid }} /> : undefined;
  const stopped = result.failure;
  return (
    <StorageOperationView
      title={t("pve.fl.templateOf", { name })}
      phase={phase}
      command={request}
      message={op.phase === "refused" ? op.planned?.result?.error?.message : (op.view?.result?.error?.message ?? op.error?.message)}
      done={t("pve.fl.templateDone", { name, vmid: vmid ?? "" })}
      result={ended}
      more={t("pve.fl.templateNote")}
      failureTitle={stopped ? t("pve.fl.stopped", { vmid: vmid ?? "" }) : undefined}
      failure={
        stopped ? (
          <TemplateStopped failure={stopped} steps={result.steps} plan={{ ...plan, vmid }} />
        ) : undefined
      }
      seconds={op.seconds}
      onConfirm={() => op.confirm()}
      onRetry={op.retry}
      // One that stopped left a VM there: another try from the same form would ask for the same id.
      onClose={() => onEnd(phase === "done" || stopped ? "done" : phase === "failed" ? "failed" : "back")}
    >
      {phase === "plan" ? (
        <TemplatePlanBody image={image} values={values} plan={plan} imageBytes={planField(op.planned, "imageDiskBytes") as number | null | undefined} steps={steps} />
      ) : undefined}
    </StorageOperationView>
  );
}

export function ImageTemplateDialog({ connection, image, places, onClose, loadBridges = api.proxmoxBridges, initial }: ImageTemplateDialogProps) {
  const { t } = useI18n();
  const storages = cloneStorages(places.storage, image.node, "vm");
  const used = places.guests.map((guest) => guest.vmid);
  const start = { ...templateValues(image, storages), ...initial };
  const state = useAccessForm<TemplateValues>(start, (values) => validateTemplate(values, used), onClose);
  const bridges = useNodeRead(connection, image.node, () => loadBridges(connection, image.node));
  const names = bridges.value?.bridges.map((bridge) => bridge.name) ?? [];
  const { values, set } = state;
  if (state.planned) {
    return (
      <TemplateRun
        connection={connection}
        image={image}
        values={state.planned}
        onEnd={(end) => {
          if (end === "done") onClose(true);
          else if (end === "failed") state.end("failed");
          else state.back();
        }}
      />
    );
  }
  return (
    <FormDialog title={t("pve.fl.template")} state={state} editing={false} ready={state.valid} onSubmit={() => state.submit(values)}>
      <Facts stack rows={[[t("pve.fl.image"), <span className="font-mono">{image.volume}</span>], [t("pve.node"), image.node]]} />
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-[2fr_1fr]">
        <TextField state={state} value="name" label={t("pve.fl.templateName")} help={t("pve.fl.templateNameHelp")} />
        <TextField state={state} value="vmid" label={t("pve.fl.vmid")} help={t("pve.fl.vmidHelp")} />
      </div>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <Field label={t("pve.fl.diskStorage")} help={t("pve.fl.diskStorageHelp")} error={storages.length ? state.message("storage") : t("pve.fl.noDiskStorage")}>
          {(tie) => (
            <Select {...tie} name="storage" value={values.storage} onChange={(event) => set({ storage: event.target.value }, "storage")} onBlur={() => state.leaveField("storage")}>
              {values.storage ? null : <option value="">{t("pve.choose")}</option>}
              {storages.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </Select>
          )}
        </Field>
        <TextField state={state} value="disk" label={t("pve.fl.disk")} help={t("pve.fl.diskHelp")} />
      </div>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-3">
        <TextField state={state} value="memory" label={t("pve.fl.memory")} />
        <TextField state={state} value="cores" label={t("pve.fl.cores")} />
        <Field label={t("pve.fl.bridge")} error={state.message("bridge")}>
          {/* Without the list of the node, its name is typed. */}
          {(tie) =>
            names.length ? (
              <Select {...tie} name="bridge" value={values.bridge} onChange={(event) => set({ bridge: event.target.value }, "bridge")}>
                {(names.includes(values.bridge) ? names : [values.bridge, ...names]).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </Select>
            ) : (
              <Input {...tie} name="bridge" autoComplete="off" spellCheck={false} value={values.bridge} onChange={(event) => set({ bridge: event.target.value }, "bridge")} onBlur={() => state.leaveField("bridge")} />
            )
          }
        </Field>
      </div>
    </FormDialog>
  );
}
