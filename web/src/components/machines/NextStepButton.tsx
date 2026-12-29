/**
 * The next step of one machine as a small button (spec 0122, FR-003, AC-004).
 *
 * The step comes from the core (`nextStep` of `machines list`); this button
 * only translates its id and calls `onStep`, which opens the page that
 * resolves it or the plan of a status read. A machine in order shows "Em
 * dia" beside a quiet "Ler de novo". The button sits above the link of the
 * row, so a click on it never opens the machine.
 */
import { AlertTriangle, ArrowUpCircle, CircleCheck, Eye, HardDrive, KeyRound, Network, PlugZap, RefreshCw, ShieldAlert, ShieldCheck, type LucideIcon } from "lucide-react";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { MachineNextStep } from "../../lib/types.ts";
import { Button } from "../ui/button.tsx";
import "../../modules/machines/messages.ts";

export const STEP_ICON: Record<MachineNextStep["id"], LucideIcon> = {
  "identity-changed": ShieldAlert,
  "identity-unknown": ShieldCheck,
  "needs-key": KeyRound,
  "never-read": RefreshCw,
  unreachable: PlugZap,
  "access-failed": AlertTriangle,
  "disk-full": HardDrive,
  updates: ArrowUpCircle,
  tailscale: Network,
  ok: RefreshCw,
};

const LEVEL_TEXT: Record<MachineNextStep["level"], string> = { error: "text-error", warn: "text-warn", info: "text-accent", ok: "text-ok" };

export interface NextStepButtonProps {
  name: string;
  step: MachineNextStep;
  onStep(): void;
  className?: string;
}

export function NextStepButton({ name, step, onStep, className }: NextStepButtonProps) {
  const { t } = useI18n();
  const Icon = STEP_ICON[step.id];
  const label = t(`mach.step.${step.id}`);
  const button = (
    <Button
      type="button"
      variant={step.id === "ok" ? "ghost" : "outline"}
      onClick={(event) => {
        event.stopPropagation();
        onStep();
      }}
      aria-label={t("mach.step.aria", { step: label, name })}
      title={step.command}
      className={cn("relative z-10 h-8 gap-1.5 px-2.5 text-xs", step.id === "ok" && "px-2")}
    >
      <Icon size={14} aria-hidden="true" className={LEVEL_TEXT[step.level]} />
      {label}
    </Button>
  );
  if (step.id !== "ok") return <span className={cn("inline-flex", className)}>{button}</span>;
  return (
    <span className={cn("inline-flex flex-col items-start gap-0.5 @5xl:flex-row @5xl:items-center @5xl:gap-1.5", className)}>
      <span className="inline-flex items-center gap-1 text-xs font-medium text-ok">
        <CircleCheck size={14} aria-hidden="true" />
        {t("mach.okShort")}
      </span>
      {button}
    </span>
  );
}

/** The icon of a step, for the boards that list them. */
export function StepIcon({ step, className }: { step: Pick<MachineNextStep, "id" | "level">; className?: string }) {
  const Icon = step.id === "ok" ? CircleCheck : STEP_ICON[step.id] ?? Eye;
  return <Icon size={16} aria-hidden="true" className={cn("shrink-0", LEVEL_TEXT[step.level], className)} />;
}
