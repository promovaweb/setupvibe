/** The form of a project (spec 0109, T040): registers a folder, creates a project with its first files, or points a project whose folder is gone to the new place. */
import { useState } from "react";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleFileChange } from "../../lib/types.ts";
import { RadioCards } from "../proxmox/RadioCards.tsx";
import { checkEnvironments, checkPath, checkProjectName, environmentList, type AnsibleData } from "./ansible.ts";
import { AnsibleOperation, type AnsibleAsk } from "./AnsibleOperation.tsx";
import { FormDialog, TextField, useForm } from "./form.tsx";
import { FileDifference } from "./parts.tsx";

type Origin = "existing" | "new";
interface Values {
  origin: Origin;
  path: string;
  name: string;
  environments: string;
}

interface ProjectDialogProps {
  /** The project whose folder is gone: only the new folder is asked. */
  moving?: string;
  /** Values the form opens with. */
  initial?: Partial<Values>;
  onClose(changed: boolean): void;
}

/** The first files of a project as the difference of any other change. */
const created = (files: AnsibleData["files"]): AnsibleFileChange[] =>
  ((files ?? []) as Array<AnsibleFileChange & { content?: string }>).map((file) => ({ path: file.path, action: "create", diff: (file.content ?? "").trimEnd().split("\n").map((line) => `+${line}`).join("\n") }));

export function ProjectDialog({ moving, initial, onClose }: ProjectDialogProps) {
  const { t } = useI18n();
  const [planned, setPlanned] = useState(false);
  const form = useForm<Values>({ origin: "existing", path: "", name: "", environments: "", ...initial }, (values) => ({
    path: checkPath(values.path),
    name: moving ? undefined : checkProjectName(values.name),
    environments: values.origin === "new" ? checkEnvironments(values.environments) : undefined,
  }));
  const { values } = form;
  const title = moving ? t("ans.pointTitle", { name: moving }) : t("ans.add");
  const named: Record<string, string> = moving || values.name ? { name: moving ?? values.name } : {};

  if (planned) {
    const ask: AnsibleAsk =
      values.origin === "new"
        ? {
            title,
            request: { command: ["ansible", "project", "init"], args: [values.path], options: { ...named, env: environmentList(values.environments).join("\n") }, fixed: ["--yes"] },
            body: (data) => created(data?.files).map((file) => <FileDifference key={file.path} file={file} />),
            done: t("ans.d.projectCreated"),
          }
        : {
            title,
            request: { command: ["ansible", "project", "add"], args: [values.path], options: named },
            body: (data) => {
              const project = data?.project as unknown as { name: string; path: string } | undefined;
              if (!project) return null;
              return <p>{data?.moved ? t("ans.d.projectMove", { name: project.name, from: String(data.moved), path: project.path }) : t("ans.d.projectAdd", { name: project.name, path: project.path })}</p>;
            },
            done: t("ans.d.projectAdded"),
          };
    return <AnsibleOperation ask={ask} onBack={() => setPlanned(false)} onClose={onClose} />;
  }

  return (
    <FormDialog title={title} ready={form.valid} onSubmit={() => setPlanned(true)} onClose={() => onClose(false)}>
      {moving ? null : (
        <RadioCards
          label={t("ans.f.origin")}
          value={values.origin}
          options={[
            { value: "existing", label: t("ans.f.existing"), help: t("ans.f.existingHelp") },
            { value: "new", label: t("ans.f.new"), help: t("ans.f.newHelp") },
          ]}
          onChange={(origin) => form.set({ origin })}
        />
      )}
      <TextField form={form} name="path" label={t("ans.f.folder")} help={t("ans.f.folderHelp")} />
      {moving ? null : <TextField form={form} name="name" label={t("ans.f.projectName")} help={t("ans.f.projectNameHelp")} />}
      {values.origin === "new" ? <TextField form={form} name="environments" label={t("ans.environments")} help={t("ans.f.environmentsHelp")} /> : null}
    </FormDialog>
  );
}
