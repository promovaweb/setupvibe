/**
 * "What the install does" of the item screen (spec 0042, FR-005 and
 * DEC-002): the dry-run plan the API already offers, asked only by its
 * button, never on opening the screen. It lists the steps of `plan.data`; a
 * command without a preview shows the command it would run instead of
 * invented steps; a failure says what failed and offers a retry. Asking
 * changes nothing on the machine.
 */
import { useId, useState } from "react";
import { Eye, ListChecks } from "lucide-react";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { Button } from "../../components/ui/button.tsx";
import { useApp } from "../../app/state.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { commandLine, plan, planSteps } from "../../lib/operations.ts";
import type { InventoryItem, OperationView } from "../../lib/types.ts";
import type { Verb } from "./model.ts";

type PlanState = { phase: "idle" } | { phase: "loading" } | { phase: "ready"; view: OperationView } | { phase: "failed"; message: string };

export function ItemPlan({ item, verb }: { item: InventoryItem; verb: Verb }) {
  const { t } = useI18n();
  const { system } = useApp();
  const heading = useId();
  const [state, setState] = useState<PlanState>({ phase: "idle" });
  const request = { command: [verb], args: [item.id], ...(verb === "remove" ? { fixed: ["--yes"] } : {}) };

  const ask = async () => {
    setState({ phase: "loading" });
    try {
      const view = await plan(request);
      if (view.status === "failed") setState({ phase: "failed", message: view.result?.error?.message ?? String(view.result?.error?.code ?? "") });
      else setState({ phase: "ready", view });
    } catch (error) {
      setState({ phase: "failed", message: error instanceof Error ? error.message : String(error) });
    }
  };

  const steps = state.phase === "ready" ? planSteps(state.view) : [];
  const noPreview = state.phase === "ready" && state.view.plan?.preview === false;
  const argv = state.phase === "ready" ? state.view.plan?.argv : undefined;
  return (
    <Panel aria-labelledby={heading}>
      <PanelHeader id={heading} title={t(`plan.title.${verb}`)} icon={ListChecks}>
        {state.phase === "idle" ? (
          <Button onClick={ask}>
            <Eye size={16} aria-hidden="true" />
            {t(`plan.ask.${verb}`)}
          </Button>
        ) : null}
      </PanelHeader>
      <div className="flex flex-col gap-3 p-4">
      {state.phase === "idle" ? <p className="text-sm text-ink-2">{t("plan.hint")}</p> : null}
      {state.phase === "loading" ? (
        <p role="status" className="text-sm text-ink-2">
          {t("plan.loading")}
        </p>
      ) : null}
      {state.phase === "failed" ? (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-sm text-error">{t("plan.failed", { message: state.message })}</p>
          <Button onClick={ask}>{t("plan.retry")}</Button>
        </div>
      ) : null}
      {state.phase === "ready" && noPreview ? (
        <div className="flex flex-col gap-2 motion-safe:transition-opacity motion-safe:duration-(--dur-short) motion-safe:starting:opacity-0">
          <p className="text-sm text-ink-2">{t("plan.noPreview")}</p>
          <code className="rounded-sm bg-well px-3 py-2 font-mono text-sm break-all">{argv?.length ? argv.join(" ") : commandLine(system?.edition ?? "", request)}</code>
        </div>
      ) : null}
      {state.phase === "ready" && !noPreview ? (
        steps.length ? (
          <ol className="row-in flex flex-col gap-1.5 text-sm">
            {steps.map((step, index) => (
              <li key={step.id} className="flex items-baseline gap-3 break-words">
                <span aria-hidden="true" className="num flex size-5 shrink-0 items-center justify-center self-start rounded-full bg-accent-soft text-xs font-semibold text-accent">
                  {index + 1}
                </span>
                <span className="min-w-0">{step.description ?? step.id}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-ink-2">{t("op.nothing")}</p>
        )
      ) : null}
      </div>
    </Panel>
  );
}
