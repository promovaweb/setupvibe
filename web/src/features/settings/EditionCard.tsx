/**
 * The edition of the service and the default edition (spec 0033, FR-013).
 * Saving the default runs the registered command `edition set` through the
 * operations of the API: first the plan, shown in a dialog, then the
 * confirmed run, followed until it ends. The web has no path of its own.
 */
import { useState } from "react";
import { Play, Save } from "lucide-react";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { Operation } from "../../lib/types.ts";

/** The seven editions of SetupVibe 2, in the order of `setupvibe edition list`. */
export const EDITIONS = ["remote", "macos", "windows", "wsl", "omarchy", "linux", "server"] as const;
const POLL_MS = 400;
const POLL_LIMIT = 150;

const steps = (plan: unknown): string[] => {
  const list = (plan as { steps?: unknown } | undefined)?.steps;
  return Array.isArray(list) ? list.map((step) => (typeof step === "string" ? step : JSON.stringify(step))) : [];
};

export function EditionCard({ serviceEdition, defaultEdition }: { serviceEdition: string; defaultEdition?: string }) {
  const { t } = useI18n();
  const [chosen, setChosen] = useState(defaultEdition ?? serviceEdition);
  const [plan, setPlan] = useState<Operation>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string }>();

  const ask = async () => {
    setBusy(true);
    setNote(undefined);
    try {
      setPlan(await api.planOperation(["edition", "set"], [chosen]));
    } catch {
      setNote({ tone: "error", text: t("edition.failed") });
    } finally {
      setBusy(false);
    }
  };

  const run = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      let operation = await api.runOperation(["edition", "set"], [chosen], plan.id);
      for (let turn = 0; turn < POLL_LIMIT && (operation.status === "running" || operation.status === "planned"); turn++) {
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
        operation = await api.operation(operation.id);
      }
      setNote(operation.status === "succeeded" ? { tone: "ok", text: t("edition.saved", { id: chosen, current: serviceEdition }) } : { tone: "error", text: operation.error?.message ?? t("edition.failed") });
    } catch {
      setNote({ tone: "error", text: t("edition.failed") });
    } finally {
      setBusy(false);
      setPlan(undefined);
    }
  };

  return (
    <div className="flex max-w-[26.25rem] flex-col gap-3">
      <dl className="flex items-center gap-3 text-sm">
        <dt className="text-ink-2">{t("edition.service")}</dt>
        <dd className="rounded-full border border-rule bg-well px-2.5 py-0.5 font-mono text-sm font-medium">{serviceEdition}</dd>
      </dl>
      <Field label={t("edition.default")} help={t("edition.defaultHelp")}>
        {(field) => (
          <Select {...field} value={chosen} onChange={(event) => setChosen(event.target.value)}>
            {EDITIONS.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <div className="flex flex-wrap items-center gap-4">
        <Button busy={busy && !plan} onClick={() => void ask()}>
          <Save size={16} aria-hidden="true" />
          {t("edition.save")}
        </Button>
        {note ? (
          <p role={note.tone === "ok" ? "status" : "alert"} className={`text-sm ${note.tone === "ok" ? "text-ok" : "text-error"}`}>
            {note.text}
          </p>
        ) : null}
      </div>
      {plan ? (
        <Dialog
          title={t("edition.plan", { id: chosen })}
          onClose={() => (busy ? undefined : setPlan(undefined))}
          footer={
            <>
              <Button disabled={busy} onClick={() => setPlan(undefined)}>
                {t("settings.cancel")}
              </Button>
              <Button variant="primary" busy={busy} onClick={() => void run()}>
                <Play size={16} aria-hidden="true" />
                {busy ? t("edition.running") : t("edition.run")}
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <p className="text-ink-2">{t("edition.planBody")}</p>
            <ol className="flex list-decimal flex-col gap-1 pl-5 font-mono text-sm">
              {steps(plan.plan).map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
