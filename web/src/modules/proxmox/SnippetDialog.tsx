/**
 * New file of cloud-init, or another content for one (spec 0104, T030). The
 * content may have credentials: it lives in the state of this dialog, goes out
 * only by `PUT /snippets/content` and is not in the plan, in the command shown
 * or in the copy that fades when a dialog closes (`secret`). The content that
 * comes to be edited was masked by the service, so a value still hidden stops
 * the saving: it would take the place of the real one.
 */
import { useEffect, useId, useState } from "react";
import { FileUp } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { buttonVariants } from "../../components/ui/button.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { runningElsewhere } from "../../lib/operations.ts";
import type { ProxmoxImageTarget, ProxmoxNewSnippet, ProxmoxSnippet, ProxmoxSnippetPlan } from "../../lib/types.ts";
import type { AccessErrors } from "./access.ts";
import { FormDialog, TextField, useAccessForm } from "./AccessForm.tsx";
import { contentError, isSnippetName, nodesOf, snippetCommand, SNIPPET_LIMIT } from "./files.ts";
import { OVERWRITE_WORDS } from "./ImageUploadRun.tsx";
import { guestNames } from "./model.ts";
import { SnippetUsers, UncheckedNote } from "./SnippetDetail.tsx";
import { StorageOperationView, type StorageEnd, type StoragePhase } from "./StorageOperation.tsx";

type Save = typeof api.saveProxmoxSnippet;
type Values = Pick<ProxmoxNewSnippet, "name" | "storage" | "node" | "content">;

interface SnippetDialogProps {
  connection: string;
  /** Storages that take a file of cloud-init now, for a new one. */
  targets: readonly ProxmoxImageTarget[];
  /** The file to edit, with its content as the service answered it. */
  snippet?: Pick<ProxmoxSnippet, "name" | "storage" | "node">;
  content?: string;
  onClose(changed: boolean): void;
  save?: Save;
  /** Values the form opens with. */
  initial?: Partial<Values>;
}

function SnippetRun({ connection, values, editing, save, onField, onEnd }: { connection: string; values: Values; editing: boolean; save: Save; onField(field: string, message: string): void; onEnd(end: StorageEnd): void }) {
  const { t, language } = useI18n();
  const [phase, setPhase] = useState<StoragePhase>("planning");
  const [plan, setPlan] = useState<ProxmoxSnippetPlan>();
  const [message, setMessage] = useState<string>();
  const [replace, setReplace] = useState(false);
  const [turn, setTurn] = useState(0);
  const overwrite = editing || replace;

  const refused = (cause: unknown, otherwise: "error" | "failed") => {
    if (runningElsewhere(cause) !== undefined) return setPhase("busy");
    const known = cause instanceof ApiError ? cause : undefined;
    const field = known?.details?.field;
    if (field === "overwrite") {
      setPlan((current) => current && { ...current, exists: true });
      return setPhase("plan");
    }
    if (known?.status === 400 && (field === "name" || field === "content")) return onField(field, known.message);
    setMessage(known?.code === "session_required" ? t("pve.sg.session") : known?.message);
    setPhase(otherwise === "error" && known && known.status >= 400 && known.status < 500 ? "refused" : otherwise);
  };

  useEffect(() => {
    let stale = false;
    setPhase("planning");
    save(connection, { ...values, ...(editing ? { overwrite: true } : {}), dry_run: true }).then(
      (answer) => {
        if (stale) return;
        setPlan(answer.plan);
        setPhase("plan");
      },
      (cause) => {
        if (!stale) refused(cause, "error");
      },
    );
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);

  const confirm = () => {
    setPhase("working");
    save(connection, { ...values, ...(overwrite ? { overwrite: true } : {}) }).then(
      () => setPhase("done"),
      (cause) => refused(cause, "failed"),
    );
  };
  const inUse = Boolean(plan?.usedBy.length);
  return (
    <StorageOperationView
      title={t("pve.fl.saveOf", { name: values.name })}
      phase={phase}
      command={snippetCommand(connection, values, overwrite)}
      message={message}
      done={t("pve.fl.saved", { name: values.name })}
      more={inUse ? t("pve.fl.nextImage") : undefined}
      force={plan?.exists && !editing ? { on: replace, onChange: setReplace } : undefined}
      words={OVERWRITE_WORDS}
      once
      onConfirm={confirm}
      onRetry={() => setTurn((value) => value + 1)}
      onClose={() => onEnd(phase === "done" ? "done" : phase === "failed" ? "failed" : "cancelled")}
    >
      {phase === "plan" && plan ? (
        <>
          {plan.exists && !editing ? <p>{t("pve.fl.exists")}</p> : null}
          <Facts
            stack
            rows={[
              [t("pve.fl.path"), <span className="font-mono">{plan.path}</span>],
              [t("pve.storage"), plan.storage],
              [t("pve.node"), plan.node],
              [t("pve.fl.size"), <span className="num">{bytes(plan.sizeBytes, language)}</span>],
              [t("pve.fl.usedBy"), <SnippetUsers usedBy={plan.usedBy} />],
            ]}
          />
          {inUse ? <p className="text-sm text-ink-2">{t("pve.fl.nextImage")}</p> : null}
          <UncheckedNote names={guestNames(plan.unchecked.map((vmid) => ({ vmid, name: null })), t)} />
        </>
      ) : undefined}
    </StorageOperationView>
  );
}

export function SnippetDialog({ connection, targets, snippet, content = "", onClose, save = api.saveProxmoxSnippet, initial }: SnippetDialogProps) {
  const { t } = useI18n();
  const pickId = useId();
  const editing = snippet !== undefined;
  const nodes = nodesOf(targets);
  const start: Values = { name: snippet?.name ?? "", node: snippet?.node ?? nodes[0] ?? "", storage: snippet?.storage ?? targets[0]?.storage ?? "", content, ...initial };
  const state = useAccessForm<Values>(start, (values): AccessErrors => (editing || isSnippetName(values.name.trim()) ? {} : { name: "pve.fl.e.snippetName" }), onClose);
  const [unread, setUnread] = useState<string>();
  const { values, set } = state;
  const wrong = contentError(values.content);
  const changed = values.content !== content;
  const here = targets.filter((entry) => entry.node === values.node);

  if (state.planned) return <SnippetRun connection={connection} values={state.planned} editing={editing} save={save} onField={state.refuse} onEnd={state.end} />;

  const take = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > SNIPPET_LIMIT) return setUnread("pve.fl.e.big");
    const text = await file.text();
    if (text.includes("\0")) return setUnread("pve.fl.e.text");
    setUnread(undefined);
    set({ content: text, ...(!editing && !values.name && isSnippetName(file.name) ? { name: file.name } : {}) }, "content");
  };
  // A hidden value is told at once: the person has to write it again. What is only empty waits for the field to be left.
  const shown = wrong?.key === "pve.fl.e.masked" || wrong?.key === "pve.fl.e.big" ? t(wrong.key, wrong.values) : wrong && values.content !== start.content ? t(wrong.key) : undefined;
  return (
    <FormDialog
      title={editing ? t("pve.fl.editOf", { name: snippet.name }) : t("pve.fl.newTitle")}
      state={state}
      editing={editing}
      ready={state.valid && !wrong && values.storage !== "" && (!editing || changed)}
      secret
      onSubmit={() => state.submit({ ...values, name: values.name.trim() })}
    >
      {editing ? (
        <Facts stack rows={[[t("pve.storage"), snippet.storage], [t("pve.node"), snippet.node]]} />
      ) : (
        <>
          <TextField state={state} value="name" label={t("pve.fl.name")} help={t("pve.fl.nameHelp")} placeholder="base-user.yaml" />
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <Field label={t("pve.node")}>
              {(tie) => (
                <Select {...tie} name="node" value={values.node} onChange={(event) => set({ node: event.target.value, storage: targets.find((entry) => entry.node === event.target.value)?.storage ?? "" })}>
                  {nodes.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t("pve.storage")} error={values.storage ? undefined : t("pve.fl.noStorage")}>
              {(tie) => (
                <Select {...tie} name="storage" value={values.storage} onChange={(event) => set({ storage: event.target.value })}>
                  {here.map((entry) => (
                    <option key={entry.storage}>{entry.storage}</option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
        </>
      )}
      <Field label={t("pve.fl.content")} help={t("pve.fl.contentHelp")} error={state.message("content") ?? (unread ? t(unread) : shown)}>
        {(tie) => (
          <textarea
            {...tie}
            name="content"
            rows={14}
            wrap="off"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={values.content}
            onChange={(event) => {
              setUnread(undefined);
              set({ content: event.target.value }, "content");
            }}
            className="w-full min-w-0 rounded-md border border-rule-strong bg-paper px-3 py-2 font-mono text-sm leading-6 text-ink outline-2 -outline-offset-2 outline-transparent hover:bg-paper-2 focus-visible:outline-focus aria-invalid:border-error"
          />
        )}
      </Field>
      <div>
        <input
          id={pickId}
          type="file"
          accept=".yaml,.yml,.json"
          className="peer sr-only"
          onClick={(event) => {
            event.currentTarget.value = "";
          }}
          onChange={(event) => void take(event.target.files?.[0])}
        />
        <label htmlFor={pickId} className={cn(buttonVariants(), "cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus")}>
          <FileUp size={16} aria-hidden="true" />
          {t("pve.fl.fromFile")}
        </label>
      </div>
    </FormDialog>
  );
}
