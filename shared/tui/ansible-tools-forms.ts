/**
 * Changes of Galaxy, of the check and of the templates in the Ansible screen
 * (spec 0113, FR-011): the command of each one and the two forms. A form
 * refuses a secret and a private key before anything runs, without repeating
 * the value; the command checks everything again.
 */
import type { GalaxyItem } from "../ansible/galaxy.ts";
import { holdsSecretInTemplateVar } from "../ansible/guard.ts";
import type { LintReport } from "../ansible/lint.ts";
import type { TemplateDetail, TemplateVariable } from "../ansible/templates.ts";
import { ansibleTuiDeps, type Failure, type Places } from "./ansible-data.ts";
import type { At, Form, Job } from "./ansible-forms.ts";
import { fixableRules, local, valueText, variableLabel } from "./ansible-tools.ts";
import { tr, type TextKey } from "./i18n.ts";
import type { FormField, FormItem, FormProblem, FormValues } from "./proxmox-form.ts";

/* ------------------------------------------------------------------ Galaxy */

export const galaxyJob = (project: string, action: "install" | "upgrade"): Job => ({
  title: tr(`ans.t.g.a.${action}`), key: action === "install" ? "i" : "a", request: { path: ["galaxy", action], args: [], options: { project } },
  body: [], done: tr("ans.t.g.installed"), working: tr("ans.t.g.working"), cancel: tr("ans.t.g.cancelConfirm"),
});

export const galaxyRemoveJob = (project: string, { kind, name, folder }: GalaxyItem): Job => ({
  title: tr("ans.t.g.a.remove", { name }), key: "d", request: { path: ["galaxy", "remove"], args: [name], options: { kind, folder, project } },
  body: [], done: tr("ans.t.g.removed", { name }),
});

/* ------------------------------------------------------------------- Check */

/** Changes nothing, so it needs no plan and its cancellation no question. */
export const lintJob = (project: string): Job => ({
  title: tr("ans.t.li.a.run"), key: "v", direct: true, request: { path: ["lint", "run"], args: [], options: { project } },
  body: [], done: "", working: tr("ans.t.li.running"), cancel: tr("ans.t.li.cancelled"),
});

export function lintFixForm(project: string, report: LintReport): Form {
  const rules = fixableRules(report);
  return {
    look: {
      title: tr("ans.t.li.a.fix"), initial: { rules: rules.join(",") },
      fields: [{ id: "rules", label: "ans.t.li.rules", help: () => tr("ans.t.li.rulesHelp"), multi: () => rules.map((value) => ({ value, label: value })) }],
    },
    submit: ({ rules: marked = "" }) => {
      const wanted = marked.split(",").filter(Boolean);
      if (!wanted.length) return { field: "rules", message: tr("ans.t.v.oneRule") };
      return {
        title: tr("ans.t.li.a.fix"), key: "f", request: { path: ["lint", "fix"], args: [], options: { ...(wanted.length < rules.length ? { rule: wanted.join("\n") } : {}), project } },
        body: [], done: tr("ans.t.li.fixed"), planning: tr("ans.t.li.planning"), working: tr("ans.t.li.fixing"), cancel: tr("ans.t.li.cancelConfirm"),
      };
    },
  };
}

/* --------------------------------------------------------------- Templates */

const KEY_START = /(?=(?:^|\s)(?:ssh-(?:ed25519|rsa)|ecdsa-sha2-\S+|sk-\S+@openssh\.com)\s)/;

/**
 * People as a person types them, `ana sudo,docker ssh-ed25519 AAAA…; bia
 * ssh-ed25519 AAAA…`, or the JSON of the command. Nothing when it is neither.
 */
export function peopleOf(text: string): string | undefined {
  if (/^\s*\[/.test(text)) return text;
  const people = text.split(";").map((one) => one.trim()).filter(Boolean).map((one) => {
    const [who = "", ...keys] = one.split(KEY_START).map((part) => part.trim());
    const [name, ...groups] = who.split(/[\s,:]+/).filter(Boolean);
    return name && keys.length ? { name, groups, keys } : undefined;
  });
  return people.every((one) => one !== undefined) ? JSON.stringify(people) : undefined;
}

const LENGTHS: Partial<Record<TemplateVariable["type"], number>> = { "public-key": 2048, people: 8192, texts: 1024, integers: 512, integer: 15 };
/** The default as the field shows it. One that cites another variable, or a file still to be created, stays out: empty keeps it. */
const initialOf = ({ type, default: value }: TemplateVariable): string => (type === "boolean" ? String(value === true) : type === "file" || type === "people" || (typeof value === "string" && value.includes("{{")) ? "" : valueText(value));
const fieldOf = (name: string) => `var_${name}`;

/** `kept` has what was typed before, to open the form again after a refusal. No secret gets there. */
export function templateForm(at: At, template: TemplateDetail, places: Places, kept: FormValues): Form {
  const title = tr("ans.t.te.a.apply", { name: local(template.title) });
  const only = places.groups.length === 1 ? places.groups[0]! : undefined;
  const targets = (): FormItem[] => [
    ...places.groups.map((name) => ({ value: name, label: tr("ans.t.scope.group", { name }) })), ...places.hosts.map((name) => ({ value: name, label: tr("ans.t.scope.host", { name }) })),
    { value: "all", label: tr("ans.t.scope.all") },
  ];
  const bool = () => [{ value: "false", label: tr("ans.t.no") }, { value: "true", label: tr("ans.t.yes") }];
  const helpOf = (one: TemplateVariable) => () => [
    local(one.description), one.rule ? local(one.rule) : "", one.type === "people" ? tr("ans.t.tf.people") : one.type === "texts" || one.type === "integers" ? tr("ans.t.tf.commas") : "",
  ].filter(Boolean).join(" ");
  const fields: FormField[] = [
    { id: "hosts", label: "ans.t.tf.hosts", help: () => tr("ans.t.tf.hostsHelp"), list: targets, ...(only === undefined ? { ask: "ans.t.tf.choose" as const } : {}) },
    ...template.variables.map((one): FormField => ({ id: fieldOf(one.name), label: `ans.t.tv.${one.name}` as TextKey, help: helpOf(one), ...(one.type === "boolean" ? { options: bool } : { maxLength: LENGTHS[one.type] ?? 256 }) })),
    { id: "file", label: "ans.t.tf.file", help: () => tr("ans.t.tf.fileHelp", { file: `${template.id}.yml` }), maxLength: 200 },
  ];
  const initial: FormValues = { hosts: only ?? "", ...Object.fromEntries(template.variables.map((one) => [fieldOf(one.name), initialOf(one)])), ...kept };
  return {
    look: { title, fields, initial, long: true },
    submit: (values): FormProblem | Job => {
      const refused = (field: string, key: TextKey): FormProblem => ({ field, message: tr(key) });
      const where = { project: at.project, environment: at.environment };
      const given: string[] = [];
      // A secret is looked for in every field before any other refusal, since the values are kept after this.
      for (const one of [...template.variables.map(({ name }) => fieldOf(name)), "file"]) if (values[one] && holdsSecretInTemplateVar(`${one === "file" ? "file" : one.slice(4)}=${values[one]}`, where, ansibleTuiDeps)) return refused(one, "ans.t.v.runSecret");
      if (!values.hosts) return refused("hosts", "ans.t.v.chooseGroup");
      for (const one of template.variables) {
        const id = fieldOf(one.name);
        const value = values[id] ?? "";
        if (one.required && !value) return refused(id, "ans.t.v.required");
        if (value === initialOf(one)) continue;
        if (!value && !["texts", "integers"].includes(one.type)) continue;
        if (one.type === "integer" && !/^-?\d+$/.test(value)) return refused(id, "ans.t.v.whole");
        const text = one.type === "people" ? peopleOf(value) : value;
        if (text === undefined) return refused(id, "ans.t.v.people");
        given.push(`${one.name}=${text}`);
      }
      Object.assign(kept, values);
      return {
        title, key: "a",
        request: { path: ["template", "apply"], args: [template.id], options: { hosts: values.hosts, ...(given.length ? { var: given.join("\n") } : {}), ...(values.file ? { file: values.file } : {}), project: at.project, env: at.environment } },
        body: [], done: tr("ans.t.te.written"),
        explain: ({ kind, field = "" }: Failure) => {
          const one = template.variables.find(({ name }) => name === field);
          if (kind === "invalid" && field === "file") return tr("ans.t.tf.fileHelp", { file: `${template.id}.yml` });
          if (kind === "exists") return `playbooks/${values.file || `${template.id}.yml`}`;
          return one ? `${variableLabel(one.name)}: ${[local(one.description), one.rule ? local(one.rule) : one.type === "people" ? tr("ans.t.v.people") : one.type === "public-key" ? tr("ans.t.v.publicKey") : ""].filter(Boolean).join(" ")}` : undefined;
        },
      };
    },
  };
}
