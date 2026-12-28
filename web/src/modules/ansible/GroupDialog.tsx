/** The form of a group of an environment (spec 0109, T040): its name and the group it goes in. */
import { useState } from "react";
import { Field, Select } from "../../components/ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { checkIdentifier, targetOptions, type Target } from "./ansible.ts";
import { AnsibleOperation } from "./AnsibleOperation.tsx";
import { FormDialog, TextField, useForm } from "./form.tsx";

interface GroupDialogProps {
  target: Target;
  groups: readonly string[];
  onClose(changed: boolean): void;
}

export function GroupDialog({ target, groups, onClose }: GroupDialogProps) {
  const { t } = useI18n();
  const [planned, setPlanned] = useState(false);
  const form = useForm({ name: "", parent: "" }, (values) => ({ name: checkIdentifier(values.name) }));
  const { name, parent } = form.values;
  if (planned) {
    return (
      <AnsibleOperation
        ask={{ title: t("ans.newGroup"), locked: true, request: { command: ["ansible", "group", "add"], args: [name], options: { ...targetOptions(target), ...(parent ? { parent } : {}) } }, done: t("ans.d.groupSaved", { name }) }}
        onBack={() => setPlanned(false)}
        onClose={onClose}
      />
    );
  }
  return (
    <FormDialog title={t("ans.newGroup")} ready={form.valid} onSubmit={() => setPlanned(true)} onClose={() => onClose(false)}>
      <TextField form={form} name="name" label={t("ans.f.name")} help={t("ans.f.groupHelp")} />
      <Field label={t("ans.f.parent")}>
        {(tie) => (
          <Select {...tie} name="parent" value={parent} onChange={(event) => form.set({ parent: event.target.value })}>
            <option value="">{t("ans.f.noParent")}</option>
            {groups.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </FormDialog>
  );
}
