/**
 * Form to add a Proxmox server (spec 0090, T045): the fields on one side and,
 * beside them, how to create the token in Proxmox. The secret of the token
 * is a password field: it leaves the state of the page as the form is sent
 * and is never written to the address nor to the storage of the browser, so
 * a refused addition asks for it again.
 *
 * `ConnectionEditForm` (spec 0120) is the same form filled in with a server:
 * the mode and the name stay as they are, the empty secret keeps the one in
 * the vault, a new address says the stored token goes to it, and a failed
 * test of the new data offers saving anyway, without the test. There the
 * secret goes back to its field, so saving anyway does not drop it.
 */
import { useRef, useState, type FormEvent } from "react";
import { CloudCog, KeyRound, Plus, Save, Server, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { ErrorNote, Segmented } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxConnection, ProxmoxConnectionEdit, ProxmoxNewConnection } from "../../lib/types.ts";
import { connectionBody, editBody, failureKey, validateConnection, type ConnectionErrors, type ConnectionField, type ConnectionValues } from "./model.ts";

const EMPTY: ConnectionValues = { name: "", mode: "api", url: "", tokenId: "", tokenSecret: "", insecure: false };
const ORDER: readonly ConnectionField[] = ["name", "url", "tokenId", "tokenSecret"];

interface ConnectionFormProps {
  /** Called with the name of the new connection once the service kept it. */
  onAdded(name: string): void;
  onCancel?(): void;
  /** The call that adds; the stories give one of their own. */
  add?(body: ProxmoxNewConnection): Promise<unknown>;
  /** Values the form opens with; never the secret. */
  initial?: Partial<Omit<ConnectionValues, "tokenSecret">>;
}

function TokenHelp() {
  const { t } = useI18n();
  return (
    <aside aria-label={t("pve.help.title")} className="flex min-w-0 flex-col gap-3 rounded-md bg-well p-4 text-sm">
      <h3 className="flex items-center gap-2 font-semibold">
        <KeyRound size={15} aria-hidden="true" className="shrink-0 text-muted" />
        {t("pve.help.title")}
      </h3>
      <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-ink-2">
        <li>{t("pve.help.step1")}</li>
        <li>{t("pve.help.step2")}</li>
        <li>{t("pve.help.step3")}</li>
        <li>{t("pve.help.step4")}</li>
      </ol>
      <p className="text-ink-2">{t("pve.help.shell")}</p>
      <CopyCommand command="pveum user token add root@pam setupvibe" />
      <CopyCommand command="pveum acl modify / --tokens 'root@pam!setupvibe' --roles PVEAuditor,PVEVMUser" />
    </aside>
  );
}

export function ConnectionForm({ onAdded, onCancel, add = api.addProxmoxConnection, initial }: ConnectionFormProps) {
  const { t } = useI18n();
  const [values, setValues] = useState<ConnectionValues>({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState<ConnectionErrors>({});
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);
  const fields = useRef<Partial<Record<ConnectionField, HTMLInputElement | null>>>({});

  const set = (change: Partial<ConnectionValues>) => {
    setValues((current) => ({ ...current, ...change }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in change))));
  };
  const show = (found: ConnectionErrors) => {
    setErrors(found);
    const first = ORDER.find((field) => found[field]);
    if (first) fields.current[first]?.focus();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFailure(undefined);
    const found = validateConnection(values);
    if (Object.keys(found).length) return show(found);
    const body = connectionBody(values);
    // The secret leaves the page with this call.
    setValues((current) => ({ ...current, tokenSecret: "" }));
    setErrors({});
    setBusy(true);
    try {
      await add(body);
    } catch (cause) {
      setBusy(false);
      const field = cause instanceof ApiError ? (cause.details?.field as ConnectionField | undefined) : undefined;
      const again: ConnectionErrors = body.tokenSecret ? { tokenSecret: "pve.e.secretAgain" } : {};
      if (field && ORDER.includes(field)) {
        const refused = field === "name" && (cause as ApiError).code === "conflict" ? "pve.e.nameTaken" : field === "tokenSecret" && !body.tokenSecret ? "pve.e.secretMissing" : `pve.e.${field}`;
        show({ ...again, [field]: refused });
      } else {
        setErrors(again);
        setFailure(t(cause instanceof ApiError && cause.status === 403 ? "pve.e.session" : "pve.e.add"));
      }
      return;
    }
    setBusy(false);
    onAdded(body.name);
  };

  const input = (field: ConnectionField, label: string, help: string, props: React.ComponentProps<typeof Input> = {}) => (
    <Field label={label} help={help} error={errors[field] ? t(errors[field]!) : undefined}>
      {(tie) => (
        <Input
          {...tie}
          ref={(node: HTMLInputElement | null) => {
            fields.current[field] = node;
          }}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={values[field]}
          onChange={(event) => set({ [field]: event.target.value })}
          {...props}
        />
      )}
    </Field>
  );

  const remote = values.mode === "api";
  return (
    <div className="@container">
      <div className={remote ? "grid gap-6 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : "grid max-w-2xl"}>
        <form noValidate aria-label={t("pve.add")} onSubmit={submit} className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Segmented
              label={t("pve.f.mode")}
              value={values.mode}
              onChange={(mode) => {
                setErrors({});
                setValues((current) => ({ ...current, mode, tokenSecret: "" }));
              }}
              options={[
                { value: "api", label: t("pve.mode.api"), icon: CloudCog },
                { value: "local", label: t("pve.mode.local"), icon: Server },
              ]}
            />
            <p className="text-sm text-ink-2">{t(remote ? "pve.mode.apiHelp" : "pve.mode.localHelp")}</p>
          </div>
          {input("name", t("pve.f.name"), t("pve.f.nameHelp"), { placeholder: "casa" })}
          {remote ? (
            <>
              {input("url", t("pve.f.url"), t("pve.f.urlHelp"), { inputMode: "url", placeholder: t("pve.f.urlPlaceholder") })}
              {input("tokenId", t("pve.f.tokenId"), t("pve.f.tokenIdHelp"), { placeholder: "root@pam!setupvibe" })}
              {input("tokenSecret", t("pve.f.tokenSecret"), t("pve.f.tokenSecretHelp"), { type: "password", name: "proxmox-token-secret", autoComplete: "new-password" })}
              <SwitchRow label={t("pve.f.insecure")} help={t("pve.f.insecureHelp")} checked={values.insecure} onCheckedChange={(insecure) => set({ insecure })} />
              {values.insecure ? (
                <Alert variant="warning">
                  <TriangleAlert aria-hidden="true" />
                  <AlertDescription>{t("pve.tls.warn")}</AlertDescription>
                </Alert>
              ) : null}
            </>
          ) : null}
          {failure ? <ErrorNote message={failure} /> : null}
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            {onCancel ? <Button onClick={onCancel}>{t("op.cancel")}</Button> : null}
            <Button type="submit" variant="primary" busy={busy}>
              {busy ? null : <Plus size={16} aria-hidden="true" />}
              {t("pve.add")}
            </Button>
          </div>
        </form>
        {remote ? <TokenHelp /> : null}
      </div>
    </div>
  );
}

interface ConnectionEditFormProps {
  /** The server as it is saved; never with its secret. */
  connection: Pick<ProxmoxConnection, "name" | "url" | "tokenId" | "tlsVerify">;
  /** Called once the service saved the new data. */
  onSaved(): void;
  onCancel?(): void;
  /** The call that saves; the stories give one of their own. */
  save?(name: string, body: ProxmoxConnectionEdit): Promise<unknown>;
}

/** A failed test of the new data: why, and that nothing was saved. */
interface TestFailure {
  key: string;
  body: ProxmoxConnectionEdit;
}

export function ConnectionEditForm({ connection, onSaved, onCancel, save = api.editProxmoxConnection }: ConnectionEditFormProps) {
  const { t } = useI18n();
  const [values, setValues] = useState<ConnectionValues>({ name: connection.name, mode: "api", url: connection.url ?? "", tokenId: connection.tokenId ?? "", tokenSecret: "", insecure: !connection.tlsVerify });
  const [errors, setErrors] = useState<ConnectionErrors>({});
  const [failure, setFailure] = useState<string>();
  const [untested, setUntested] = useState<TestFailure>();
  const [nothing, setNothing] = useState(false);
  const [busy, setBusy] = useState(false);
  const fields = useRef<Partial<Record<ConnectionField, HTMLInputElement | null>>>({});
  const { body, goesTo } = editBody(connection, values);

  const set = (change: Partial<ConnectionValues>) => {
    setValues((current) => ({ ...current, ...change }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in change))));
    setNothing(false);
    setUntested(undefined);
  };

  const send = async (sent: ProxmoxConnectionEdit) => {
    // The secret leaves the page with this call.
    setValues((current) => ({ ...current, tokenSecret: "" }));
    setErrors({});
    setFailure(undefined);
    setUntested(undefined);
    setBusy(true);
    try {
      await save(connection.name, sent);
    } catch (cause) {
      setBusy(false);
      const again: ConnectionErrors = sent.tokenSecret ? { tokenSecret: "pve.e.secretAgain" } : {};
      if (cause instanceof ApiError && cause.status === 502) {
        // The new data did not answer: nothing was saved, and it may be saved without the test, with the secret typed.
        setValues((current) => ({ ...current, tokenSecret: sent.tokenSecret ?? "" }));
        setUntested({ key: failureKey(cause.details?.kind, cause.details?.reason), body: sent });
        return;
      }
      const field = cause instanceof ApiError ? (cause.details?.field as ConnectionField | undefined) : undefined;
      if (field && ORDER.includes(field)) {
        setErrors({ ...again, [field]: `pve.e.${field}` });
        fields.current[field]?.focus();
      } else {
        setErrors(again);
        setFailure(t(cause instanceof ApiError && cause.status === 403 ? "pve.ed.session" : "pve.ed.failed"));
      }
      return;
    }
    setBusy(false);
    onSaved();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const found = validateConnection(values);
    if (Object.keys(found).length) {
      setErrors(found);
      const first = ORDER.find((field) => found[field]);
      if (first) fields.current[first]?.focus();
      return;
    }
    if (!Object.keys(body).length) return setNothing(true);
    await send(body);
  };

  const input = (field: ConnectionField, label: string, help: string, props: React.ComponentProps<typeof Input> = {}) => (
    <Field label={label} help={help} error={errors[field] ? t(errors[field]!) : undefined}>
      {(tie) => (
        <Input
          {...tie}
          ref={(node: HTMLInputElement | null) => {
            fields.current[field] = node;
          }}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={values[field]}
          onChange={(event) => set({ [field]: event.target.value })}
          {...props}
        />
      )}
    </Field>
  );

  return (
    <div className="@container">
      <div className="grid gap-6 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <form noValidate aria-label={t("pve.ed.form")} onSubmit={submit} className="flex min-w-0 flex-col gap-3">
          {input("url", t("pve.f.url"), t("pve.f.urlHelp"), { inputMode: "url", placeholder: t("pve.f.urlPlaceholder") })}
          {input("tokenId", t("pve.f.tokenId"), t("pve.f.tokenIdHelp"), { placeholder: "root@pam!setupvibe" })}
          {input("tokenSecret", t("pve.f.tokenSecret"), t("pve.ed.secretKeep"), { type: "password", name: "proxmox-token-secret", autoComplete: "new-password" })}
          <SwitchRow label={t("pve.f.insecure")} help={t("pve.f.insecureHelp")} checked={values.insecure} onCheckedChange={(insecure) => set({ insecure })} />
          {values.insecure ? (
            <Alert variant="warning">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>{t("pve.tls.warn")}</AlertDescription>
            </Alert>
          ) : null}
          {goesTo ? (
            <Alert variant="warning">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>{t("pve.ed.tokenGoes", { url: goesTo })}</AlertDescription>
            </Alert>
          ) : null}
          {nothing ? <p role="status" className="text-sm text-ink-2">{t("pve.ed.nothing")}</p> : null}
          {untested ? (
            <div role="alert" className="flex items-start gap-2 rounded-sm border border-error-line bg-error-soft px-3 py-2 text-sm text-error">
              <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="font-medium">{t(untested.key)}</p>
                <p className="text-ink-2">{t("pve.ed.notSaved")}</p>
              </div>
            </div>
          ) : null}
          {failure ? <ErrorNote message={failure} /> : null}
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            {onCancel ? <Button onClick={onCancel}>{t("op.cancel")}</Button> : null}
            {untested ? (
              <Button busy={busy} onClick={() => void send({ ...untested.body, test: false })}>
                {t("pve.ed.saveAnyway")}
              </Button>
            ) : null}
            <Button type="submit" variant="primary" busy={busy}>
              {busy ? null : <Save size={16} aria-hidden="true" />}
              {t("pve.ed.save")}
            </Button>
          </div>
        </form>
        <TokenHelp />
      </div>
    </div>
  );
}
