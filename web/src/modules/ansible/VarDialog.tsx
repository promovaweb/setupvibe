/** The form of a variable in open text (spec 0109, T040). A name that looks like a secret does not go on: it leads to the form of the secret, with the name filled in and without the value. */
import { useState } from "react";
import { LockKeyhole, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleScope } from "../../lib/types.ts";
import { checkIdentifier, EVERY_MACHINE, looksSecret, scopeOf, scopeOptions, scopeValue, targetOptions, type Places, type Target } from "./ansible.ts";
import { AnsibleOperation } from "./AnsibleOperation.tsx";
import { FormDialog, ScopeField, TextField, useForm } from "./form.tsx";

interface VarDialogProps {
  target: Target;
  places: Places;
  /** Who the variable starts applying to. */
  scope?: AnsibleScope;
  /** The variable to change; without it, the form creates one. */
  variable?: { name: string; value: string };
  /** The name is of a secret: the form of the secret takes its place. */
  onSecret(name: string, scope: AnsibleScope): void;
  onClose(changed: boolean): void;
}

export function VarDialog({ target, places, scope = EVERY_MACHINE, variable, onSecret, onClose }: VarDialogProps) {
  const { t } = useI18n();
  const [planned, setPlanned] = useState(false);
  const form = useForm({ name: variable?.name ?? "", value: variable?.value ?? "", scope: scopeValue(scope) }, (values) => ({ name: checkIdentifier(values.name), value: values.value ? undefined : "ans.v.required" }));
  const { name, value } = form.values;
  const chosen = scopeOf(form.values.scope);
  const secret = looksSecret(name);
  const title = variable ? t("ans.f.editVar", { name: variable.name }) : t("ans.newVar");
  if (planned) {
    return (
      <AnsibleOperation
        ask={{ title, locked: true, request: { command: ["ansible", "var", "set"], args: [name, value], options: { ...targetOptions(target), ...scopeOptions(chosen) } }, done: t("ans.d.varSaved", { name }) }}
        onBack={() => setPlanned(false)}
        onClose={onClose}
      />
    );
  }
  return (
    <FormDialog
      title={title}
      ready={form.valid && !secret && (!variable || value !== variable.value || form.values.scope !== scopeValue(scope))}
      instead={
        secret ? (
          <Button variant="primary" onClick={() => onSecret(name, chosen)}>
            <LockKeyhole size={16} aria-hidden="true" />
            {t("ans.f.asSecret")}
          </Button>
        ) : undefined
      }
      onSubmit={() => setPlanned(true)}
      onClose={() => onClose(false)}
    >
      {variable ? null : <TextField form={form} name="name" label={t("ans.f.name")} help={t("ans.f.groupHelp")} />}
      {secret ? (
        <Alert variant="warning" role="status">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{t("ans.f.secretName", { name })}</AlertDescription>
        </Alert>
      ) : (
        <TextField form={form} name="value" label={t("ans.f.value")} help={t("ans.f.valueHelp")} />
      )}
      <ScopeField value={form.values.scope} places={places} onChange={(next) => form.set({ scope: next })} />
    </FormDialog>
  );
}
