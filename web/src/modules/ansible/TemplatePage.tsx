/**
 * One template of playbook as a full page
 * (`/ansible/:project/:environment/templates/:template`, spec 0113): what to
 * know before, the form of its variables, the secrets it reads and what it
 * does. It only creates files, and each one is shown before it is written.
 */
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, FileCode2, KeySquare, LayoutTemplate, ListChecks, ListOrdered, Package, Plus, Trash2 } from "lucide-react";
import { Link, useRoute } from "wouter";
import { ActionText, enter, PageHeader } from "../../components/shell/PageHeader.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { inputClass } from "../../components/ui/input.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleTemplate, AnsibleTemplateSecret, AnsibleTemplateVariable, AnsibleText } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { DetailSkeleton } from "../proxmox/DetailSkeleton.tsx";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, secretOption, type AnsibleCalls, type AnsibleData, type Places, type Refusal, type Target } from "./ansible.ts";
import { AnsibleOperation } from "./AnsibleOperation.tsx";
import { Notes } from "./Notes.tsx";
import { ReadFailure, readPlaces, Section, useRead } from "./parts.tsx";
import { Missing, PlaceBody, usePlace } from "./place.tsx";
import { playbookHref, tabHref, TEMPLATE_ROUTE } from "./routes.ts";
import { HostNames } from "./RunLaunch.tsx";
import { isExpression, sentVariables, startValues, withoutSecret, wrongWith, type FieldValue, type Person, type TemplateValues } from "./template-form.ts";
import { wordsIn } from "./TemplatesTab.tsx";

type SecretState = "present" | "missing" | "unknown";

export function TemplatePage({ calls = CALLS }: { calls?: AnsibleCalls }) {
  const { t, language } = useI18n();
  const words = wordsIn(language);
  const [, params] = useRoute<{ project: string; environment: string; template: string }>(TEMPLATE_ROUTE);
  const target: Target = { project: decodeSegment(params?.project), environment: decodeSegment(params?.environment) };
  const { project, environment } = target;
  const id = decodeSegment(params?.template);
  const place = usePlace(calls, project);
  const read = useRead(() => calls.read(project, "template", { template: id }), [project, id]);
  const places = useRead(() => readPlaces(calls, target), [project, environment]);
  const template = read.data?.template;
  const list = tabHref(target, "templates");
  return (
    <>
      <PageHeader
        title={template ? words(template.title) : id}
        icon={LayoutTemplate}
        meta={
          <div className="flex flex-col gap-1.5 text-sm text-ink-2">
            {template ? <p className="measure">{words(template.summary)}</p> : null}
            <Meta items={[project, environment]} />
          </div>
        }
        actions={
          <Button asChild className="pointer-coarse:min-h-11 pointer-coarse:min-w-11">
            <Link href={list}>
              <ArrowLeft size={16} aria-hidden="true" />
              <ActionText>{t("ans.dt.back")}</ActionText>
            </Link>
          </Button>
        }
      />
      <PlaceBody target={target} place={place}>
        {template && places.data ? (
          <TemplateBody key={`${environment} ${id}`} target={target} template={template} places={places.data} calls={calls} />
        ) : read.failed && read.refusal?.code === "not_found" ? (
          <Missing title={t("ans.tp.notFound")} body={t("ans.tp.notFoundBody", { name: id })} href={list} action={t("ans.tp.back")} />
        ) : read.failed ? (
          <ReadFailure refusal={read.refusal} message={t("ans.tp.oneError")} onRetry={read.reload} />
        ) : (
          <DetailSkeleton />
        )}
      </PlaceBody>
    </>
  );
}

function TemplateBody({ target, template, places, calls }: { target: Target; template: AnsibleTemplate; places: Places; calls: AnsibleCalls }) {
  const { t, language } = useI18n();
  const words = wordsIn(language);
  const secrets = useRead(() => calls.read(target.project, "secrets", { env: target.environment }), [target.project, target.environment]);
  const stateOf = (name: string): SecretState => (!secrets.data ? "unknown" : secrets.data.secrets.some((secret) => secret.name === name || secret.variable === name) ? "present" : "missing");
  const warnings = template.warnings.map(words);
  return (
    <>
      {warnings.length || template.changesAccess ? <Notes label={t("ans.tp.warnings")} title={t(template.changesAccess ? "ans.tp.accessTitle" : "ans.tp.warnings")} items={warnings} /> : null}
      <div className="grid items-start gap-gutter lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel aria-labelledby="sv-ans-tpl-form" style={enter(1)} className="enter-rise h-auto min-w-0">
          <PanelHeader id="sv-ans-tpl-form" title={t("ans.tp.form")} icon={ListChecks} />
          <TemplateForm target={target} template={template} places={places} onCreated={secrets.reload} />
        </Panel>
        <div className="flex min-w-0 flex-col gap-gutter">
          {template.secrets.length ? (
            <Panel aria-labelledby="sv-ans-tpl-secrets" style={enter(2)} className="enter-rise h-auto">
              <PanelHeader id="sv-ans-tpl-secrets" title={t("ans.tp.secrets")} icon={KeySquare} />
              <div className="flex flex-col gap-4 p-4">
                <p className="text-sm text-ink-2">{t("ans.tp.secretsBody")}</p>
                <ul className="flex flex-col gap-3">
                  {template.secrets.map((secret) => (
                    <li key={secret.name} className="flex flex-col items-start gap-1">
                      <span className="font-mono text-code font-medium wrap-anywhere">{secret.name}</span>
                      <SecretBadge secret={secret} state={stateOf(secret.name)} />
                      <span className="text-sm text-ink-2">{words(secret.description)}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild className="w-fit pointer-coarse:min-h-11">
                  <Link href={tabHref(target, "secrets")}>{t("ans.tl.openSecrets")}</Link>
                </Button>
              </div>
            </Panel>
          ) : null}
          <Panel aria-labelledby="sv-ans-tpl-collections" style={enter(3)} className="enter-rise h-auto">
            <PanelHeader id="sv-ans-tpl-collections" title={t("ans.tp.collectionsPlan")} icon={Package} />
            <div className="p-4 text-sm">
              {template.collections.length ? (
                <ul className="flex flex-col gap-2">
                  {template.collections.map((entry) => (
                    <li key={entry.name} className="flex flex-wrap items-baseline gap-x-3 font-mono text-code">
                      <span className="wrap-anywhere">{entry.name}</span>
                      <span className="text-ink-2">{entry.version}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-2">{t("ans.tp.noCollections")}</p>
              )}
            </div>
          </Panel>
          <Panel aria-labelledby="sv-ans-tpl-tasks" style={enter(4)} className="enter-rise h-auto">
            <PanelHeader id="sv-ans-tpl-tasks" title={t("ans.tp.tasks")} icon={ListOrdered}>
              <span className="num text-sm text-ink-2">{template.tasks.length}</span>
            </PanelHeader>
            <ol lang="en" aria-label={t("ans.tp.tasks")} tabIndex={0} className="mt-2 flex max-h-112 flex-col overflow-y-auto px-4 pb-3 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
              {template.tasks.map((task, index) => (
                <li key={index} className="flex min-w-0 items-baseline gap-3 border-b border-rule py-2 last:border-b-0">
                  <span className="num w-6 shrink-0 text-right text-ink-2">{index + 1}</span>
                  <span className="flex min-w-0 flex-col wrap-anywhere">
                    {task.name}
                    {task.when === "always" ? null : <span lang={language} className="text-ink-2">{t(task.when === "on-failure" ? "ans.tp.onFailure" : "ans.tp.onChange")}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}

function SecretBadge({ secret, state }: { secret: Pick<AnsibleTemplateSecret, "optional">; state: SecretState }) {
  const { t } = useI18n();
  if (state === "missing" && secret.optional) return <StatusBadge tone="off">{t("ans.tp.secret.optional")}</StatusBadge>;
  return <StatusBadge tone={state === "present" ? "ok" : state === "missing" ? "warn" : "off"}>{t(`ans.tp.secret.${state}`)}</StatusBadge>;
}

/** Every one of a group of the inventory, never the ones Ansible makes by itself. */
const ownGroups = (places: Places) => places.groups.filter((name) => name !== "all" && name !== "ungrouped");

interface TemplateFormProps {
  target: Target;
  template: AnsibleTemplate;
  places: Places;
  onCreated(): void;
}
function TemplateForm({ target, template, places, onCreated }: TemplateFormProps) {
  const { t, language } = useI18n();
  const words = wordsIn(language);
  const groups = ownGroups(places);
  const known = groups.length + places.hosts.length > 0;
  const start = `${template.id}.yml`;
  const [hosts, setHosts] = useState(groups.length === 1 ? groups[0]! : "");
  const [file, setFile] = useState(start);
  const [values, setValues] = useState<TemplateValues>(() => startValues(template));
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  /** What the service refused, by field, until the field changes. */
  const [refused, setRefused] = useState<Record<string, string>>({});
  const [planning, setPlanning] = useState(false);
  const refusal = useRef<Refusal>(undefined);

  const change = (name: string, apply: () => void) => {
    apply();
    setRefused(({ [name]: _gone, ...rest }) => rest);
  };
  const set = (name: string, value: FieldValue) => change(name, () => setValues((current) => ({ ...current, [name]: value })));
  const leave = (name: string) => setLeft((current) => new Set(current).add(name));
  const wrong = (variable: AnsibleTemplateVariable) => wrongWith(variable, values[variable.name]);
  const messageOf = (variable: AnsibleTemplateVariable) => {
    const key = wrong(variable);
    return refused[variable.name] ?? (key && left.has(variable.name) ? t(key) : undefined);
  };
  const missing = [...(hosts.trim() ? [] : [t("ans.tp.hosts")]), ...template.variables.filter(wrong).map((variable) => shortLabel(words(variable.description)))];

  const back = () => {
    const why = refusal.current;
    setPlanning(false);
    if (!why) return;
    const field = typeof why.details?.field === "string" ? why.details.field : undefined;
    if (isSecret(why)) return setValues((current) => withoutSecret(template, current, field));
    const variable = template.variables.find((entry) => entry.name === field);
    const reason = why.details?.reason;
    if (variable) setRefused({ [variable.name]: reason === "required" ? t("ans.tp.fieldRequired") : variable.rule ? words(variable.rule) : t("ans.tp.fieldInvalid") });
    else if (field === "file") setRefused({ file: t(reason === "exists" ? "ans.tp.exists" : "ans.tp.fieldInvalid") });
    else if (field === "hosts") setRefused({ hosts: t("ans.tp.hostsChoose") });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (missing.length) return;
    refusal.current = undefined;
    setPlanning(true);
  };
  const variables = sentVariables(template, values);
  return (
    <>
      <form noValidate autoComplete="off" onSubmit={submit} className="flex flex-col gap-4 p-4">
        <Field label={t("ans.tp.hosts")} help={t(known ? "ans.tp.hostsHelp" : "ans.tp.noPlaces")} error={refused.hosts} className="min-w-0">
          {(tie) =>
            known ? (
              <Select {...tie} name="hosts" value={hosts} onChange={(event) => change("hosts", () => setHosts(event.target.value))}>
                <option value="" disabled>
                  {t("ans.tp.hostsChoose")}
                </option>
                {([["ans.scope.groups", groups], ["ans.scope.hosts", places.hosts]] as const).map(([label, names]) =>
                  names.length ? (
                    <optgroup key={label} label={t(label)}>
                      {names.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </optgroup>
                  ) : null,
                )}
                <option value="all">{t("ans.tp.hostsAll")}</option>
              </Select>
            ) : (
              <Input {...tie} name="hosts" autoComplete="off" autoCapitalize="none" spellCheck={false} value={hosts} onChange={(event) => change("hosts", () => setHosts(event.target.value))} />
            )
          }
        </Field>
        {template.variables.map((variable) => (
          <VariableField key={variable.name} variable={variable} value={values[variable.name]!} error={messageOf(variable)} onChange={(value) => set(variable.name, value)} onLeave={() => leave(variable.name)} />
        ))}
        <Field label={t("ans.tp.file")} help={t("ans.tp.fileHelp")} error={refused.file} className="min-w-0">
          {(tie) => <Input {...tie} name="file" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={start} value={file} onChange={(event) => change("file", () => setFile(event.target.value))} />}
        </Field>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-rule pt-4">
          <Button type="submit" variant="primary" disabled={missing.length > 0}>
            <ListChecks size={16} aria-hidden="true" />
            {t("ans.f.plan")}
          </Button>
          {missing.length ? <p className="text-sm wrap-anywhere text-ink-2">{t("ans.tp.toFill", { names: missing.join(", ") })}</p> : null}
        </div>
      </form>
      {planning ? (
        <AnsibleOperation
          ask={{
            title: t("ans.tp.applyOf", { title: words(template.title) }),
            request: {
              command: ["ansible", "template", "apply"],
              args: [template.id],
              options: { project: target.project, env: target.environment, hosts: hosts.trim(), ...(variables ? { var: variables } : {}), ...(file.trim() && file.trim() !== start ? { file: file.trim() } : {}) },
            },
            confirmLabel: t("ans.tp.apply"),
            leads: true,
            ownNotes: true,
            body: (data) => <TemplatePlan data={data} access={template.changesAccess} />,
            done: (data) => t("ans.tp.done", { file: String(data?.file ?? "") }),
            result: (data) => <Created target={target} data={data} />,
            explain: (why) => {
              refusal.current = why;
              if (!why) return undefined;
              if (isSecret(why)) return { title: t("ans.tp.secretRefused"), help: <SecretWay target={target} /> };
              return why.details?.field && why.details.reason !== "changed" ? { title: t("ans.tp.refused"), help: null } : undefined;
            },
          }}
          onBack={back}
          onClose={(changed) => {
            back();
            if (changed) onCreated();
          }}
        />
      ) : null}
    </>
  );
}

/** The first words of a description, enough to find the field. */
const shortLabel = (text: string) => text.split(/[:.(]/)[0]!.trim();

const isSecret = (refusal: Refusal) => refusal.details?.reason === "secret" || secretOption(refusal) === "var";

function SecretWay({ target }: { target: Target }) {
  const { t } = useI18n();
  return (
    <>
      <p className="text-sm">{t("ans.tp.secretHelp")}</p>
      <Button asChild className="w-fit pointer-coarse:min-h-11">
        <Link href={tabHref(target, "secrets")}>
          <KeySquare size={16} aria-hidden="true" />
          {t("ans.tl.openSecrets")}
        </Link>
      </Button>
    </>
  );
}

/** What is decided besides the files, which the dialog shows after it. */
function TemplatePlan({ data, access }: { data: AnsibleData | undefined; access: boolean }) {
  const { t, language } = useI18n();
  const words = wordsIn(language);
  const hosts = (data?.target as { hosts?: string[] } | undefined)?.hosts ?? [];
  const collections = (data?.collections as Array<{ name: string; version: string; installed: string | null; missing: boolean | null; added: boolean }> | undefined) ?? [];
  const secrets = ((data?.secrets as Array<AnsibleTemplateSecret & { state: SecretState }> | undefined) ?? []).filter((secret) => secret.state !== "present" && !secret.optional);
  const warnings = ((data?.warnings as AnsibleText[] | undefined) ?? []).map(words);
  return (
    <>
      <p className="text-ink-2">{t("ans.tp.applyIntro")}</p>
      {access ? <Notes label={t("ans.tp.warnings")} title={t("ans.tp.accessTitle")} items={warnings} /> : null}
      <Section title={t("ans.tp.reached")}>{hosts.length ? <HostNames hosts={hosts} /> : <p className="text-sm text-ink-2">{t("ans.tp.noHosts")}</p>}</Section>
      {collections.length ? (
        <Section title={t("ans.tp.collectionsPlan")}>
          <ul className="flex flex-col gap-2">
            {collections.map((entry) => (
              <li key={entry.name} className="flex flex-col">
                <span className="font-mono text-code wrap-anywhere">{entry.name} {entry.version}</span>
                <Meta className="text-sm text-ink-2" items={[entry.missing === null ? t("ans.tp.col.unknown") : entry.missing ? t("ans.tp.col.missing") : t("ans.tp.col.installed", { version: entry.installed ?? "—" }), entry.added && t("ans.tp.col.added")]} />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      {secrets.length ? (
        <Section title={t("ans.tp.secrets")}>
          <ul className="flex flex-col gap-2">
            {secrets.map((secret) => (
              <li key={secret.name} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-mono text-code wrap-anywhere">{secret.name}</span>
                <SecretBadge secret={secret} state={secret.state} />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </>
  );
}

/** The playbook exists: what is still missing and the way to simulate and run it. */
function Created({ target, data }: { target: Target; data: AnsibleData | undefined }) {
  const { t } = useI18n();
  const missing = ((data?.secrets as Array<{ name: string; state: SecretState; optional: boolean }> | undefined) ?? []).filter((secret) => secret.state === "missing" && !secret.optional).map((secret) => secret.name);
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm">{t("ans.tp.next")}</p>
      {data?.install ? <p className="text-sm">{t("ans.tp.nextInstall")}</p> : null}
      {missing.length ? <p className="text-sm wrap-anywhere">{t("ans.tp.nextSecrets", { names: missing.join(", ") })}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="primary" className="pointer-coarse:min-h-11">
          <Link href={playbookHref(target, String(data?.file ?? ""))}>
            <FileCode2 size={16} aria-hidden="true" />
            {t("ans.tp.openPlaybook")}
          </Link>
        </Button>
        {data?.install ? (
          <Button asChild className="pointer-coarse:min-h-11">
            <Link href={tabHref(target, "galaxy")}>{t("ans.tl.openGalaxy")}</Link>
          </Button>
        ) : null}
        {missing.length ? (
          <Button asChild className="pointer-coarse:min-h-11">
            <Link href={tabHref(target, "secrets")}>{t("ans.tl.openSecrets")}</Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

interface VariableFieldProps {
  variable: AnsibleTemplateVariable;
  value: FieldValue;
  error?: string;
  onChange(value: FieldValue): void;
  onLeave(): void;
}
/** One variable: its words as the label, its name beside it and the rule of its value under it. */
function VariableField({ variable, value, error, onChange, onLeave }: VariableFieldProps) {
  const { t, language } = useI18n();
  const words = wordsIn(language);
  const { name, type } = variable;
  const label = words(variable.description);
  if (type === "boolean") return <SwitchRow label={label} help={name} checked={value === true} onCheckedChange={onChange} />;
  if (Array.isArray(value)) return <PeopleField label={label} name={name} people={value} onChange={onChange} />;
  const text = value as string;
  const fallback = !variable.required && text.trim() === "" && variable.default !== "" && !Array.isArray(variable.default) ? t("ans.tp.emptyDefault", { value: String(variable.default) }) : undefined;
  const help = [variable.required ? t("ans.tp.required") : undefined, variable.rule ? words(variable.rule) : undefined, type === "texts" || type === "integers" ? t("ans.tp.commas") : undefined, fallback].filter(Boolean).join(" ");
  return (
    <Field label={label} aside={<code className="shrink-0 font-mono text-xs text-ink-2 max-sm:hidden">{name}</code>} help={help || undefined} error={error} className="min-w-0">
      {(tie) => (
        <Input
          {...tie}
          name={name}
          inputMode={type === "integer" ? "numeric" : undefined}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={type === "public-key" ? "ssh-ed25519 AAAA…" : isExpression(variable) ? String(variable.default) : undefined}
          value={text}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onLeave}
        />
      )}
    </Field>
  );
}

/** The people of the team, one after another, with fields and never a text to be written by hand. */
function PeopleField({ label, name, people, onChange }: { label: string; name: string; people: Person[]; onChange(people: Person[]): void }) {
  const { t } = useI18n();
  const next = useRef(people.reduce((most, person) => Math.max(most, person.id), 0));
  const change = (id: number, part: Partial<Person>) => onChange(people.map((person) => (person.id === id ? { ...person, ...part } : person)));
  const typed = { autoComplete: "off", autoCapitalize: "none", spellCheck: false } as const;
  const rows: ReactNode[] = people.map((person, index) => (
    <fieldset key={person.id} className="flex min-w-0 flex-col gap-2 border-t border-rule pt-4">
      <legend className="sr-only">{t("ans.tp.person", { n: index + 1 })}</legend>
      <div className="flex items-center justify-between gap-3">
        <span aria-hidden="true" className="text-sm font-semibold">{t("ans.tp.person", { n: index + 1 })}</span>
        <Button aria-label={t("ans.tp.removePerson", { n: index + 1 })} onClick={() => onChange(people.filter((entry) => entry.id !== person.id))}>
          <Trash2 size={16} aria-hidden="true" />
          {t("ans.remove")}
        </Button>
      </div>
      <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
        <Field label={t("ans.tp.account")} className="min-w-0">
          {(tie) => <Input {...tie} {...typed} name={`${name}-${index}-name`} value={person.name} onChange={(event) => change(person.id, { name: event.target.value })} />}
        </Field>
        <Field label={t("ans.tp.groups")} help={t("ans.tp.groupsHelp")} className="min-w-0">
          {(tie) => <Input {...tie} {...typed} name={`${name}-${index}-groups`} value={person.groups} onChange={(event) => change(person.id, { groups: event.target.value })} />}
        </Field>
      </div>
      <Field label={t("ans.tp.keys")} help={t("ans.tp.keysHelp")} className="min-w-0">
        {(tie) => <textarea {...tie} {...typed} name={`${name}-${index}-keys`} rows={3} className={cn(inputClass, "h-auto resize-y py-2 font-mono text-code")} value={person.keys} onChange={(event) => change(person.id, { keys: event.target.value })} />}
      </Field>
    </fieldset>
  ));
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-4">
      <p className="text-sm font-medium">{label}</p>
      {rows.length ? rows : <p className="text-sm text-ink-2">{t("ans.tp.noPeople")}</p>}
      <Button className="self-start" onClick={() => onChange([...people, { id: ++next.current, name: "", groups: "", keys: "" }])}>
        <Plus size={16} aria-hidden="true" />
        {t("ans.tp.addPerson")}
      </Button>
    </div>
  );
}
