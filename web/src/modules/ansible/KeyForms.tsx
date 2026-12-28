/**
 * The three forms that carry a key or a phrase (spec 0109, T041), each by its
 * own route and never by an operation. What is typed leaves the field when
 * it is sent, and a refusal asks for it again. The result comes in the same
 * dialog.
 */
import { useEffect, useRef, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { ErrorNote } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleKeyAccepted } from "../../lib/types.ts";
import { checkPath, refusalOf, refusalText, type AnsibleCalls, type Refusal, type Target } from "./ansible.ts";
import { FormDialog, HiddenField, TextField, useForm, useHidden } from "./form.tsx";
import { Outcome } from "./WriteDialog.tsx";

interface KeyFormProps {
  target: Target;
  calls: AnsibleCalls;
  onClose(changed: boolean): void;
}
const MIN_PHRASE = 12;

function useSend() {
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal>();
  const send = async (call: () => Promise<void>) => {
    setBusy(true);
    setRefusal(undefined);
    try {
      await call();
    } catch (cause) {
      setRefusal(refusalOf(cause));
    }
    setBusy(false);
  };
  return { busy, refusal, reason: refusal?.details?.reason, send };
}

function Refused({ refusal, title }: { refusal: Refusal | undefined; title?: string }) {
  const { t } = useI18n();
  if (!refusal) return null;
  const why = refusalText(refusal, t);
  return <ErrorNote message={title ?? why.title} hint={title ? undefined : why.detail} />;
}

export function KeyRegister({ target, calls, onClose }: KeyFormProps) {
  const { t } = useI18n();
  const hidden = useHidden();
  const { busy, refusal, reason, send } = useSend();
  const [saved, setSaved] = useState<AnsibleKeyAccepted>();
  const env = target.environment;
  return (
    <FormDialog
      title={t("ans.k.registerTitle", { env })}
      ready={hidden.length > 0}
      busy={busy}
      action={t("ans.k.save")}
      onSubmit={() => void send(async () => setSaved(await calls.setKey(target.project, env, { key: hidden.take() })))}
      onClose={() => onClose(saved !== undefined)}
      result={saved ? <Accepted env={env} files={saved.encryptedFiles} /> : undefined}
    >
      <p>{t("ans.k.registerBody")}</p>
      <HiddenField hidden={hidden} name="environment-key" label={t("ans.k.field")} help={t("ans.k.fieldHelp")} />
      <Refused refusal={refusal} title={reason === "wrong-key" ? t("ans.e.badKey") : undefined} />
    </FormDialog>
  );
}

function Accepted({ env, files }: { env: string; files: number }) {
  const { t } = useI18n();
  return (
    <Outcome tone="ok" role="status" title={t("ans.k.saved", { env })}>
      <p className="text-sm">{t("ans.k.opens", { n: files })}</p>
    </Outcome>
  );
}

export function KeyExport({ target, calls, onClose }: KeyFormProps) {
  const { t } = useI18n();
  const phrase = useHidden();
  const again = useHidden();
  const form = useForm({ path: "" }, (values) => ({ path: checkPath(values.path) }));
  const [allow, setAllow] = useState(false);
  const [made, setMade] = useState<string>();
  const { busy, refusal, reason, send } = useSend();
  const env = target.environment;
  const same = phrase.equals(again);
  return (
    <FormDialog
      title={t("ans.k.exportTitle", { env })}
      ready={form.valid && phrase.length >= MIN_PHRASE && same}
      busy={busy}
      action={t("ans.k.export")}
      onSubmit={() =>
        void send(async () => {
          const passphrase = phrase.take();
          again.clear();
          setMade((await calls.keyFile(target.project, env, "export", { path: form.values.path, passphrase, ...(allow ? { allow_in_repo: true } : {}) })).path);
        })
      }
      onClose={() => onClose(made !== undefined)}
      result={
        made ? (
          <div className="flex flex-col gap-3">
            <Outcome tone="ok" role="status" title={t("ans.k.exported")} />
            <CopyCommand command={made} />
            <p className="text-sm text-ink-2">{t("ans.k.exportedHint")}</p>
          </div>
        ) : undefined
      }
    >
      <p>{t("ans.k.exportBody")}</p>
      <TextField form={form} name="path" label={t("ans.k.out")} help={t("ans.k.outHelp")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <HiddenField hidden={phrase} name="phrase" label={t("ans.k.phrase")} help={t("ans.k.phraseHelp")} />
        <HiddenField hidden={again} name="phrase-again" label={t("ans.k.repeat")} error={again.length > 0 && !same ? t("ans.k.different") : undefined} />
      </div>
      <Refused refusal={refusal} title={reason === "exists" ? t("ans.e.fileExists") : undefined} />
      {reason === "in-repo" || allow ? <SwitchRow label={t("ans.k.allow")} checked={allow} onCheckedChange={setAllow} /> : null}
    </FormDialog>
  );
}

export function KeyImport({ target, calls, onClose }: KeyFormProps) {
  const { t } = useI18n();
  const phrase = useHidden();
  const held = useRef("");
  const form = useForm({ path: "" }, (values) => ({ path: checkPath(values.path) }));
  const [other, setOther] = useState<{ project: string; environment: string }>();
  const [saved, setSaved] = useState<AnsibleKeyAccepted>();
  const { busy, refusal, reason, send } = useSend();
  const env = target.environment;
  useEffect(() => () => void (held.current = ""), []);
  const save = async () => {
    const passphrase = held.current;
    held.current = "";
    setOther(undefined);
    setSaved(await calls.keyFile(target.project, env, "import", { path: form.values.path, passphrase }));
  };
  const read = async () => {
    held.current = phrase.take();
    try {
      const { from } = await calls.keyFile(target.project, env, "import", { path: form.values.path, passphrase: held.current, dry_run: true });
      // The key of another place may be a mistake: the person confirms before it is saved.
      if (from && (from.project !== target.project || from.environment !== env)) return setOther(from);
    } catch (cause) {
      held.current = "";
      throw cause;
    }
    await save();
  };
  return (
    <FormDialog
      title={t("ans.k.importTitle", { env })}
      ready={other !== undefined || (form.valid && phrase.length > 0)}
      busy={busy}
      action={t(other ? "op.confirm" : "ans.k.import")}
      onSubmit={() => void send(other ? save : read)}
      onClose={() => onClose(saved !== undefined)}
      result={saved ? <Accepted env={env} files={saved.encryptedFiles} /> : undefined}
    >
      {other ? (
        <Alert variant="warning" role="alert">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{t("ans.k.other", { project: other.project, env: other.environment })}</AlertDescription>
        </Alert>
      ) : (
        <>
          <p>{t("ans.k.importBody")}</p>
          <TextField form={form} name="path" label={t("ans.k.in")} help={t("ans.k.inHelp")} />
          <HiddenField hidden={phrase} name="phrase" label={t("ans.k.inPhrase")} />
        </>
      )}
      <Refused refusal={refusal} title={reason === "wrong-key" ? t("ans.e.badKey") : undefined} />
    </FormDialog>
  );
}
