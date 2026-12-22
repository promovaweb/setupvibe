/**
 * Scale dialog for a Docker Swarm service (spec 0087, T021).
 *
 * Prompts for the target replica count (integer 0 to 100, prefilled with the
 * current value) using `Dialog`, `Field` and `Input`, then hands the request
 * off to `OperationDialog` so scaling runs through plan, confirmation,
 * progress and result.
 */
import { useState, type FormEvent } from "react";
import { Scaling } from "lucide-react";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { DockerService } from "../../lib/types.ts";

interface ScaleDialogProps {
  service: DockerService;
  onClose(): void;
  onConfirm(replicas: number): void;
}

export function ScaleDialog({ service, onClose, onConfirm }: ScaleDialogProps) {
  const { t } = useI18n();
  const initial = typeof service.replicas === "number" ? String(service.replicas) : "1";
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string>();

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) {
      setError(t("dk.scale.invalid"));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100) {
      setError(t("dk.scale.invalid"));
      return;
    }
    setError(undefined);
    onConfirm(parsed);
  };

  return (
    <Dialog
      title={t("dk.scale.title", { name: service.name })}
      onClose={onClose}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            {t("op.cancel")}
          </Button>
          <Button type="button" variant="primary" onClick={() => submit()}>
            <Scaling size={16} aria-hidden="true" />
            {t("dk.v.scale")}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-3">
        {typeof service.replicas === "number" ? (
          <p className="text-sm text-ink-2">{t("dk.scale.current", { n: service.replicas })}</p>
        ) : null}
        <Field label={t("dk.scale.replicas")} help={t("dk.scale.help")} error={error}>
          {(props) => (
            <Input
              {...props}
              type="number"
              min={0}
              max={100}
              step={1}
              required
              autoFocus
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                if (error) setError(undefined);
              }}
            />
          )}
        </Field>
      </form>
    </Dialog>
  );
}
