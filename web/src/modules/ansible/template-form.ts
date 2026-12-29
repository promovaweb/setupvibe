/** The form of a template (spec 0113): what is typed, what is missing and what goes to the service. Only what differs from the default is sent. */
import type { AnsibleTemplate, AnsibleTemplateVariable } from "../../lib/types.ts";
import { lineList } from "./ansible.ts";

export interface Person {
  /** Only for the page, so removing one keeps the fields of the others. */
  id: number;
  name: string;
  groups: string;
  keys: string;
}
export type FieldValue = string | boolean | Person[];
export type TemplateValues = Record<string, FieldValue>;

export const commaList = (text: string) => text.split(/[,\n]/).map((entry) => entry.trim()).filter(Boolean);
/** A default that is an expression of Ansible: it is shown as a hint, never as something the person typed. */
export const isExpression = (variable: AnsibleTemplateVariable) => typeof variable.default === "string" && variable.default.includes("{{");

export function startValue(variable: AnsibleTemplateVariable): FieldValue {
  const { type, default: value } = variable;
  if (type === "people") return [];
  if (type === "boolean") return value === true;
  if (isExpression(variable) || value === null || value === undefined) return "";
  return Array.isArray(value) ? value.join(", ") : String(value);
}
export const startValues = (template: AnsibleTemplate): TemplateValues => Object.fromEntries(template.variables.map((variable) => [variable.name, startValue(variable)]));

const WHOLE = /^\d+$/;
const complete = (person: Person) => person.name.trim() !== "" && lineList(person.keys).length > 0;
/** Key of what is wrong with a field; the rules of each value are of the service. */
export function wrongWith(variable: AnsibleTemplateVariable, value: FieldValue | undefined): string | undefined {
  if (Array.isArray(value)) return value.every(complete) && !(variable.required && !value.length) ? undefined : "ans.tp.fieldRequired";
  if (typeof value !== "string") return undefined;
  if (value.trim() === "") return variable.required ? "ans.tp.fieldRequired" : undefined;
  if (variable.type === "integer") return WHOLE.test(value.trim()) ? undefined : "ans.tp.wholeNumber";
  if (variable.type === "integers") return commaList(value).every((entry) => WHOLE.test(entry)) ? undefined : "ans.tp.wholeNumber";
  return undefined;
}

/** The value as the service reads it; nothing when it is the default. */
function sentValue(variable: AnsibleTemplateVariable, value: FieldValue): string | undefined {
  const other = (next: unknown) => (JSON.stringify(next) === JSON.stringify(variable.default) ? undefined : typeof next === "string" ? next : JSON.stringify(next));
  if (Array.isArray(value)) return other(value.map(({ name, groups, keys }) => ({ name: name.trim(), groups: commaList(groups), keys: lineList(keys) })));
  if (typeof value === "boolean") return other(value);
  const text = value.trim();
  if (variable.type === "texts") return other(commaList(text));
  if (variable.type === "integers") return other(commaList(text).map(Number));
  if (text === "") return undefined;
  return other(variable.type === "integer" ? Number(text) : text);
}
export function sentVariables(template: AnsibleTemplate, values: TemplateValues): string {
  return template.variables
    .flatMap((variable) => {
      const value = sentValue(variable, values[variable.name] ?? startValue(variable));
      return value === undefined ? [] : `${variable.name}=${value}`;
    })
    .join("\n");
}

const PRIVATE = /PRIVATE KEY/;
/**
 * After a refusal because of a secret, what may hold it leaves the page: the
 * field the service named or the ones with a private key; when neither tells,
 * every text that was typed.
 */
export function withoutSecret(template: AnsibleTemplate, values: TemplateValues, field: string | undefined): TemplateValues {
  const typed = template.variables.filter((variable) => variable.type !== "boolean" && variable.type !== "integer" && variable.type !== "integers" && JSON.stringify(values[variable.name]) !== JSON.stringify(startValue(variable)));
  const named = typed.filter((variable) => variable.name === field);
  const seen = named.length ? named : typed.filter((variable) => PRIVATE.test(JSON.stringify(values[variable.name])));
  return { ...values, ...Object.fromEntries((seen.length ? seen : typed).map((variable) => [variable.name, startValue(variable)])) };
}
