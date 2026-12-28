/**
 * The form of a secret (spec 0109, T041): what it is for, who it applies to
 * and where the value comes from. A generated one is an operation, because
 * nobody sends a value. A typed one goes only by its own route
 * (`SecretSend`): it leaves the hidden field when the plan opens, waits in the
 * hand of that dialog and is gone after it is sent, closed or refused.
 */
import { useEffect, useRef, useState } from "react";
import { useApp } from "../../app/state.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleNewSecret, AnsibleScope, AnsibleSecret, AnsibleSecretChange } from "../../lib/types.ts";
import { RadioCards } from "../proxmox/RadioCards.tsx";
import { CALLS, checkIdentifier, checkLength, EVERY_MACHINE, hasChanged, NO_PLACES, PURPOSE_NAMES, refusalOf, scopeOf, scopeOptions, scopeValue, secretId, showCommand, targetOptions, type AnsibleCalls, type Places, type Purpose, type Refusal, type Target } from "./ansible.ts";
import { AnsibleOperation } from "./AnsibleOperation.tsx";
import { FormDialog, HiddenField, ScopeField, TextField, useForm, useHidden } from "./form.tsx";
import { Section } from "./parts.tsx";
import { WriteDialog, type WritePhase } from "./WriteDialog.tsx";

/** What the dialog is about: a new secret, maybe with the name known, or another value for one that exists. */
export interface SecretAsk {
  name?: string;
  scope?: AnsibleScope;
  change?: boolean;
}
interface SecretDialogProps {
  target: Target;
  places?: Places;
  ask?: SecretAsk;
  /** The secrets the environment has, to say that one will be replaced. */
  known?: readonly AnsibleSecret[];
  calls?: AnsibleCalls;
  onClose(changed: boolean): void;
}
type Origin = "generate" | "type";

const purposeOf = (name: string | undefined): Purpose => (name === PURPOSE_NAMES.become ? "become" : name === PURPOSE_NAMES.ssh ? "ssh" : "general");

export function SecretDialog({ target, places = NO_PLACES, ask = {}, known = [], calls = CALLS, onClose }: SecretDialogProps) {
  const { t } = useI18n();
  const hidden = useHidden();
  const [lines, setLines] = useState(false);
  const [step, setStep] = useState<"form" | "generate" | "send">("form");
  const value = useRef("");
  // Closing the dialog, however it closes, lets go of what was typed.
  useEffect(() => () => void (value.current = ""), []);
  const form = useForm<{ purpose: Purpose; name: string; scope: string; origin: Origin; length: string }>(
    { purpose: purposeOf(ask.name), name: ask.name ?? "", scope: scopeValue(ask.scope ?? EVERY_MACHINE), origin: "generate", length: "32" },
    (values) => ({ name: values.purpose === "general" ? checkIdentifier(values.name) : undefined, length: values.origin === "generate" ? checkLength(values.length) : undefined }),
  );
  const { purpose, origin, length } = form.values;
  const scope = scopeOf(form.values.scope);
  const name = purpose === "general" ? form.values.name : PURPOSE_NAMES[purpose];
  const exists = Boolean(ask.change) || known.some((secret) => secretId(secret) === secretId({ name, scope }));
  const title = ask.change ? t("ans.n.changeTitle", { name }) : t("ans.s.new");
  const typing = origin === "type";
  const back = () => {
    value.current = "";
    hidden.clear();
    setStep("form");
  };

  if (step === "generate") {
    return (
      <AnsibleOperation
        ask={{
          title,
          locked: true,
          request: { command: ["ansible", "secret", "generate"], args: purpose === "general" ? [name] : [], options: { ...(purpose === "general" ? {} : { as: purpose }), ...targetOptions(target), ...scopeOptions(scope), length, ...(exists ? { replace: true as const } : {}) } },
          done: t("ans.n.saved", { name }),
          result: () => <ShowInTerminal target={target} name={name} scope={scope} />,
        }}
        onBack={back}
        onClose={onClose}
      />
    );
  }
  if (step === "send") {
    return (
      <SecretSend
        title={title}
        target={target}
        name={name}
        scope={scope}
        take={() => {
          const typed = value.current;
          value.current = "";
          return typed;
        }}
        calls={calls}
        onBack={back}
        onClose={onClose}
      />
    );
  }

  return (
    <FormDialog
      title={title}
      ready={form.valid && (!typing || hidden.length > 0)}
      onSubmit={() => {
        if (typing) value.current = hidden.take();
        setStep(typing ? "send" : "generate");
      }}
      onClose={() => {
        hidden.clear();
        onClose(false);
      }}
    >
      {ask.change ? null : (
        <>
          <RadioCards label={t("ans.n.purpose")} value={purpose} options={(["general", "become", "ssh"] as const).map((option) => ({ value: option, label: t(`ans.n.${option}`), help: t(`ans.n.${option}Help`) }))} onChange={(next) => form.set({ purpose: next })} />
          {purpose === "general" ? <TextField form={form} name="name" label={t("ans.f.name")} help={t("ans.n.nameHelp")} /> : null}
          <ScopeField value={form.values.scope} places={places} onChange={(next) => form.set({ scope: next })} help={exists ? t("ans.n.exists") : undefined} />
        </>
      )}
      <RadioCards
        label={t("ans.n.origin")}
        value={origin}
        options={[
          { value: "generate", label: t("ans.n.generate"), help: t(purpose === "general" ? "ans.n.generateHelp" : "ans.n.generateLogin") },
          { value: "type", label: t("ans.n.type"), help: t("ans.n.typeHelp") },
        ]}
        onChange={(next) => {
          setLines(false);
          hidden.clear();
          form.set({ origin: next });
        }}
      />
      {typing ? (
        <HiddenField hidden={hidden} name="secret-value" label={t("ans.n.value")} help={t("ans.n.valueHelp")} error={lines && !hidden.length ? t("ans.n.lines", { name: name || "<nome>" }) : undefined} onLines={() => setLines(true)} />
      ) : (
        <TextField form={form} name="length" label={t("ans.n.length")} help={t("ans.n.lengthHelp")} inputMode="numeric" />
      )}
    </FormDialog>
  );
}

/** The value is never shown here: a terminal does, with this command. */
export function ShowInTerminal({ target, name, scope }: { target: Target; name: string; scope: AnsibleScope | null }) {
  const { t } = useI18n();
  const { system } = useApp();
  return (
    <Section title={t("ans.s.show")}>
      <CopyCommand command={showCommand(system?.edition ?? "", target, name, scope)} />
      <p className="text-sm text-ink-2">{t("ans.s.showHelp")}</p>
    </Section>
  );
}

interface SecretSendProps {
  title: string;
  target: Target;
  name: string;
  scope: AnsibleScope;
  /** Hands the value over once; the next call answers an empty text. */
  take(): string;
  calls: AnsibleCalls;
  onBack(): void;
  onClose(changed: boolean): void;
}

/** The typed value: the plan is asked without it, and only the confirmation carries it, tied to that plan. */
function SecretSend({ title, target, name, scope, take, calls, onBack, onClose }: SecretSendProps) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<WritePhase>("planning");
  const [plan, setPlan] = useState<AnsibleSecretChange>();
  const [refusal, setRefusal] = useState<Refusal>();
  const [turn, setTurn] = useState(0);
  const body: AnsibleNewSecret = { env: target.environment, ...scopeOptions(scope) };
  const refused = (cause: unknown, otherwise: WritePhase) => {
    const next = refusalOf(cause);
    setRefusal(next);
    setPhase(hasChanged(next) ? "stale" : otherwise);
  };
  useEffect(() => {
    let left = false;
    setPhase("planning");
    calls.setSecret(target.project, name, { ...body, dry_run: true }).then(
      (answer) => {
        if (left) return;
        setPlan(answer);
        setPhase("plan");
      },
      (cause) => {
        if (left) return;
        take();
        refused(cause, "refused");
      },
    );
    return () => {
      left = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);
  const send = () => {
    setPhase("working");
    calls.setSecret(target.project, name, { ...body, expect: plan?.digest, value: take() }).then(
      () => setPhase("done"),
      (cause) => refused(cause, "failed"),
    );
  };
  return (
    <WriteDialog
      title={title}
      phase={phase}
      files={plan?.files}
      notes={plan?.notes}
      refusal={refusal}
      done={t("ans.n.saved", { name })}
      result={phase === "done" ? <ShowInTerminal target={target} name={name} scope={scope} /> : undefined}
      onConfirm={send}
      // The value was let go with the refusal: reading again goes back to the form, to type it once more.
      onAgain={onBack}
      onRetry={() => setTurn((value) => value + 1)}
      onBack={onBack}
      onClose={() => {
        take();
        onClose(phase === "done" || phase === "failed");
      }}
    />
  );
}
