/**
 * One form to add and to edit a managed machine (spec 0122, FR-005 to
 * FR-008, AC-006 to AC-008, AC-011 to AC-013).
 *
 * First the large "Colar comando ou endereço" field: `parseSshPaste` of the
 * core reads the ssh line the provider sent and fills user, address, port
 * and key, saying what it understood and what it left out; nothing runs and
 * nothing connects. Then three blocks: Identificação (name, tags), Conexão
 * (address, port, user) and Acesso (key). A repeated name is refused in its
 * field, a repeated address is a warning with the link to the machine that
 * has it, and without a complete key pair in `~/.ssh` the Acesso block says
 * what the ssh will do and leads to creating a key or importing.
 *
 * From `lg` the guide sits beside the form and follows the focus; below it,
 * the help of the field in focus shows right under the field, and the ssh
 * line and what happens on save come right before the Save button. The page
 * keeps the operation: this form only validates and hands the values over.
 */
import { useMemo, useRef, useState, type ReactNode } from "react";
import { ClipboardPaste, KeyRound, Pencil, Plus, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { enter } from "../../components/shell/PageHeader.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ManagedLocalKey, ManagedMachine } from "../../lib/types.ts";
import { parseSshPaste, sshCommandLine } from "../../../../shared/machines/ssh-paste.ts";
import { FieldHelp, GuideAfter, MachineGuide, type GuideField } from "./MachineGuide.tsx";
import { isValidAddress, isValidMachineName, isValidPort, isValidUser, sameAddress } from "./model.ts";
import "./messages.ts";

export interface MachineFormValues {
  name: string;
  address: string;
  user: string;
  port: string;
  keyPath: string;
  tags: string;
}

export const EMPTY_MACHINE: MachineFormValues = { name: "", address: "", user: "", port: "22", keyPath: "", tags: "" };

export interface MachineFormProps {
  mode: "new" | "edit";
  initial?: MachineFormValues;
  /** The machines of the list, for the repeated name and address. */
  machines: readonly ManagedMachine[];
  /** Local keys; undefined while they load. */
  keys?: readonly ManagedLocalKey[];
  /** Where Cancelar goes. */
  cancelHref: string;
  onSubmit(values: MachineFormValues): void;
}

type PasteNote = { ok: true; text: string; ignored?: string } | { ok: false; text: string };

const baseName = (path: string) => path.split("/").filter(Boolean).pop() ?? path;

/** A fieldset with its legend, one of the three blocks of the form. */
function Block({ legend, children, className }: { legend: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cn("flex min-w-0 flex-col gap-2 border-t border-rule pt-3", className)}>
      <legend className="float-left mb-0.5 w-full text-xs font-semibold tracking-wide text-ink-2 uppercase">{legend}</legend>
      {children}
    </fieldset>
  );
}

export function MachineForm({ mode, initial = EMPTY_MACHINE, machines, keys, cancelHref, onSubmit }: MachineFormProps) {
  const { t } = useI18n();
  const [values, setValues] = useState<MachineFormValues>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof MachineFormValues, string>>>({});
  const [focus, setFocus] = useState<GuideField | null>(null);
  const [paste, setPaste] = useState("");
  const [note, setNote] = useState<PasteNote>();
  const refs = { name: useRef<HTMLInputElement>(null), address: useRef<HTMLInputElement>(null), user: useRef<HTMLInputElement>(null), port: useRef<HTMLInputElement>(null) };

  const complete = useMemo(() => (keys ?? []).filter((k) => !k.publicOnly && k.privatePath), [keys]);
  const editing = mode === "edit";
  const nameTaken = !editing && values.name.trim() !== "" && machines.some((m) => m.name === values.name.trim());
  const twins = sameAddress(machines, values.address, editing ? values.name : undefined);
  const command = sshCommandLine({ user: values.user, address: values.address, port: values.port, keyPath: values.keyPath || null });

  const set = (field: keyof MachineFormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  /** Fills the fields from a pasted text; nothing runs, an invalid value never reaches a field. */
  const apply = (text: string) => {
    const result = parseSshPaste(text);
    if (!result.ok) {
      setNote({ ok: false, text: t(`mach.form.pasteBad.${result.reason}`) });
      return;
    }
    const { user, address, port, keyPath } = result.value;
    const ignored = [...result.value.ignored];
    const key = keyPath ? complete.find((k) => k.name === baseName(keyPath) || k.privatePath === keyPath) : undefined;
    if (keyPath && !key) ignored.push(`-i ${keyPath}`);
    setValues((prev) => ({
      ...prev,
      address,
      ...(user ? { user } : {}),
      ...(port ? { port: String(port) } : {}),
      ...(key?.privatePath ? { keyPath: key.privatePath } : {}),
    }));
    setErrors((prev) => ({ ...prev, address: undefined, user: user ? undefined : prev.user, port: undefined }));
    const parts = [
      user ? t("mach.form.pasteUser", { v: user }) : null,
      t("mach.form.pasteAddress", { v: address }),
      port ? t("mach.form.pastePort", { v: port }) : null,
      key ? t("mach.form.pasteKey", { v: key.name }) : null,
    ].filter(Boolean);
    setNote({ ok: true, text: t("mach.form.pasteOk", { parts: parts.join(", ") }), ...(ignored.length ? { ignored: t("mach.form.pasteIgnored", { list: ignored.join(", ") }) } : {}) });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const next: Partial<Record<keyof MachineFormValues, string>> = {};
    if (!editing && !isValidMachineName(values.name)) next.name = t("mach.form.nameErr");
    else if (nameTaken) next.name = t("mach.form.nameTaken");
    if (!isValidAddress(values.address)) next.address = t("mach.form.addressErr");
    if (!isValidPort(values.port)) next.port = t("mach.form.portErr");
    if (!isValidUser(values.user)) next.user = t("mach.form.userErr");
    setErrors(next);
    const first = (["name", "address", "port", "user"] as const).find((field) => next[field]);
    if (first) {
      refs[first].current?.focus();
      return;
    }
    onSubmit(values);
  };

  /** Focus handlers of a field: the guide follows it, and leaving it brings the overview back. */
  const follow = (field: GuideField) => ({ onFocus: () => setFocus(field), onBlur: () => setFocus((current) => (current === field ? null : current)) });
  /** The help of the field in focus, under the field, on a phone. */
  const inline = (field: GuideField) => (focus === field ? <FieldHelp field={field} titled={false} className="enter-rise rounded-md bg-well p-3 lg:hidden" /> : null);

  return (
    <div data-layout="fluid" className="grid grid-cols-1 items-start gap-gutter lg:grid-cols-[minmax(0,1fr)_minmax(18rem,26rem)]">
      <form onSubmit={submit} noValidate style={enter(1)} className="enter-rise flex min-w-0 flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
        <div className="flex flex-col gap-1.5">
          <Field label={t("mach.form.paste")} help={t("mach.form.pasteHelp")}>
            {(props) => (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  {...props}
                  {...follow("paste")}
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="ssh deploy@203.0.113.10 -p 2222"
                  value={paste}
                  className="h-10 font-mono text-sm"
                  onChange={(e) => setPaste(e.target.value)}
                  onPaste={(e) => {
                    const text = e.clipboardData?.getData("text") ?? "";
                    if (!text) return;
                    e.preventDefault();
                    setPaste(text);
                    apply(text);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      apply(paste);
                    }
                  }}
                />
                <Button type="button" className="h-10" onClick={() => apply(paste)}>
                  <ClipboardPaste size={16} aria-hidden="true" />
                  {t("mach.form.pasteBtn")}
                </Button>
              </div>
            )}
          </Field>
          <div data-paste-result="" role="status" aria-live="polite" className={cn("text-sm", !note && "sr-only")}>
            {note ? (
              <p className={cn("flex flex-col gap-0.5 rounded-md border px-3 py-2", note.ok ? "border-ok-line bg-ok-soft text-ink" : "border-warn-line bg-warn-soft text-ink")}>
                <span>{note.text}</span>
                {note.ok && note.ignored ? <span className="text-ink-2">{note.ignored}</span> : null}
              </p>
            ) : null}
          </div>
          {inline("paste")}
        </div>

        <Block legend={t("mach.form.identification")}>
          <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Field label={t("mach.form.name")} help={editing ? t("mach.form.readOnlyName") : t("mach.form.nameShort")} error={errors.name ?? (nameTaken ? t("mach.form.nameTaken") : undefined)}>
                {(props) => (
                  <Input {...props} {...follow("name")} ref={refs.name} type="text" autoComplete="off" spellCheck={false} placeholder="web-1" value={values.name} readOnly={editing} className={editing ? "bg-well text-ink-2" : undefined} onChange={(e) => set("name", e.target.value)} />
                )}
              </Field>
              {inline("name")}
            </div>
            <div className="flex flex-col gap-2">
              <Field label={t("mach.form.tags")} help={t("mach.form.tagsShort")}>
                {(props) => <Input {...props} {...follow("tags")} type="text" autoComplete="off" placeholder="prod, staycloud" value={values.tags} onChange={(e) => set("tags", e.target.value)} />}
              </Field>
              {inline("tags")}
            </div>
          </div>
        </Block>

        <Block legend={t("mach.form.connection")}>
          <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(6rem,0.5fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-2">
              <Field label={t("mach.form.address")} help={t("mach.form.addressShort")} error={errors.address}>
                {(props) => <Input {...props} {...follow("address")} ref={refs.address} type="text" autoComplete="off" spellCheck={false} placeholder="203.0.113.10" value={values.address} onChange={(e) => set("address", e.target.value)} />}
              </Field>
              {inline("address")}
            </div>
            <div className="flex flex-col gap-2">
              <Field label={t("mach.form.port")} help={t("mach.form.portShort")} error={errors.port}>
                {(props) => <Input {...props} {...follow("port")} ref={refs.port} type="text" inputMode="numeric" autoComplete="off" value={values.port} onChange={(e) => set("port", e.target.value)} />}
              </Field>
              {inline("port")}
            </div>
            <div className="flex flex-col gap-2">
              <Field label={t("mach.form.user")} help={t("mach.form.userShort")} error={errors.user}>
                {(props) => <Input {...props} {...follow("user")} ref={refs.user} type="text" autoComplete="off" spellCheck={false} placeholder="deploy" value={values.user} onChange={(e) => set("user", e.target.value)} />}
              </Field>
              {inline("user")}
            </div>
          </div>
          {twins.length ? (
            <p data-duplicate="" className="flex items-start gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-sm text-ink">
              <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-warn" />
              <span>
                <span>{t("mach.form.dupAddress")}</span>{" "}
                {twins.map((m, index) => (
                  <span key={m.name}>
                    {index ? ", " : null}
                    <Link href={`/machines/${encodeURIComponent(m.name)}`} className="font-mono font-medium text-ink underline decoration-rule underline-offset-2 hover:decoration-accent">
                      {m.name}
                    </Link>
                  </span>
                ))}
                . <span className="text-ink-2">{t("mach.form.dupAddressEnd")}</span>
              </span>
            </p>
          ) : null}
        </Block>

        <Block legend={t("mach.form.access")}>
          <div className="flex flex-col gap-2">
            <Field label={t("mach.form.key")} help={t("mach.form.keyShort")}>
              {(props) => (
                <Select {...props} {...follow("key")} value={values.keyPath} onChange={(e) => set("keyPath", e.target.value)}>
                  <option value="">{t("mach.form.keyNone")}</option>
                  {complete.map((k) => (
                    <option key={k.name} value={k.privatePath!}>
                      {k.name} ({k.type})
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {inline("key")}
          </div>
          {keys && complete.length === 0 ? (
            <div className="flex flex-col gap-2 rounded-md border border-rule bg-well px-3 py-2.5 text-sm">
              <p className="flex items-start gap-2 text-ink">
                <KeyRound size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
                {t("mach.help.form.noKey")}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 pl-6">
                <Link href="/machines/keys/new" className="font-medium text-ink underline decoration-rule underline-offset-2 hover:decoration-accent">
                  {t("mach.form.createKey")}
                </Link>
                <Link href="/machines/import" className="font-medium text-ink underline decoration-rule underline-offset-2 hover:decoration-accent">
                  {t("mach.form.importOther")}
                </Link>
              </div>
            </div>
          ) : null}
        </Block>

        <GuideAfter command={command} mode={mode} className="rounded-md bg-well p-3 lg:hidden" />

        <div className="flex flex-wrap items-center gap-2 border-t border-rule pt-3">
          <Button type="submit" variant="primary">
            {editing ? <Pencil size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
            {t("mach.save")}
          </Button>
          <Button type="button" variant="ghost" asChild>
            <Link href={cancelHref}>{t("mach.cancel")}</Link>
          </Button>
        </div>
      </form>

      <MachineGuide field={focus} command={command} mode={mode} className="sticky top-4 hidden lg:flex" />
    </div>
  );
}
