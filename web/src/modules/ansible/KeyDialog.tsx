/**
 * What is done with the key of an environment (spec 0109, T041). Generating,
 * changing and removing are commands with a plan, and the two that can lose
 * the secrets ask for the name of the environment. Registering, exporting and
 * importing carry a key or a phrase, so they go by their own route
 * (`KeyForms`).
 */
import { useRef, useState } from "react";
import { Download, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleKey } from "../../lib/types.ts";
import { CALLS, targetOptions, type AnsibleCalls, type AnsibleData, type Target } from "./ansible.ts";
import { AnsibleOperation, type AnsibleAsk } from "./AnsibleOperation.tsx";
import { TypedName } from "./form.tsx";
import { KeyExport, KeyImport, KeyRegister } from "./KeyForms.tsx";

export type KeyAction = "generate" | "register" | "export" | "import" | "rotate" | "remove";

interface KeyDialogProps {
  target: Target;
  action: KeyAction;
  /** What is known about the key; it says whether a copy was ever made. */
  row?: AnsibleKey;
  calls?: AnsibleCalls;
  onClose(changed: boolean): void;
}

export function KeyDialog({ target, action: first, row, calls = CALLS, onClose }: KeyDialogProps) {
  // Generating and changing a key lead to its copy without going back to the page.
  const [action, setAction] = useState(first);
  const changed = useRef(false);
  const close = (now: boolean) => onClose(now || changed.current);
  const form = { target, calls, onClose: close };
  if (action === "register") return <KeyRegister {...form} />;
  if (action === "export") return <KeyExport {...form} />;
  if (action === "import") return <KeyImport {...form} />;
  return (
    <KeyCommand
      key={action}
      action={action}
      target={target}
      row={row}
      onExport={(ran) => {
        changed.current ||= ran;
        setAction("export");
      }}
      onClose={close}
    />
  );
}

interface KeyCommandProps {
  action: "generate" | "rotate" | "remove";
  target: Target;
  row?: AnsibleKey;
  /** To the export; `ran` is true when the key already changed. */
  onExport(ran: boolean): void;
  onClose(changed: boolean): void;
}

function KeyCommand({ action, target, row, onExport, onClose }: KeyCommandProps) {
  const { t, language } = useI18n();
  const [typed, setTyped] = useState("");
  const env = target.environment;
  const exportButton = (label: string, ran: boolean) => (
    <Button className="mt-2" onClick={() => onExport(ran)}>
      <Download size={16} aria-hidden="true" />
      {label}
    </Button>
  );
  const never =
    row && !row.exportedAt && row.encryptedFiles > 0 ? (
      <Alert variant="warning" role="note">
        <TriangleAlert aria-hidden="true" />
        <AlertDescription>
          <p>{t("ans.k.never")}</p>
          {exportButton(t("ans.k.exportFirst"), false)}
        </AlertDescription>
      </Alert>
    ) : row?.exportedAt ? (
      <p className="text-ink-2">{t("ans.k.lastCopy", { date: dateTime(row.exportedAt, language) })}</p>
    ) : null;
  const keep = (data: AnsibleData | undefined) => (
    <>
      <Alert variant="warning" role="note">
        <TriangleAlert aria-hidden="true" />
        <AlertDescription>
          <p className="font-medium">{t("ans.k.keep")}</p>
          <p>{t("ans.k.keepBody")}</p>
          {exportButton(t("ans.k.export"), true)}
        </AlertDescription>
      </Alert>
      {typeof data?.backup === "string" ? <p className="text-sm text-ink-2">{t("ans.k.backup", { path: data.backup })}</p> : null}
    </>
  );
  // The name goes with the plan, which the command refuses without it; the button waits for the person to type it.
  const named = { options: { ...targetOptions(target), "confirm-name": env } };
  const gate = { ready: typed === env, field: <TypedName name={env} value={typed} onChange={setTyped} /> };

  const asks: Record<KeyCommandProps["action"], AnsibleAsk> = {
    generate: {
      title: t("ans.k.generateTitle", { env }),
      request: { command: ["ansible", "key", "generate"], options: targetOptions(target) },
      body: <p>{t("ans.k.generateBody")}</p>,
      done: t("ans.k.generated", { env }),
      result: keep,
    },
    rotate: {
      title: t("ans.k.rotateTitle", { env }),
      request: { command: ["ansible", "key", "rotate"], ...named },
      destructive: true,
      ownNotes: true,
      confirmLabel: t("ans.k.rotate"),
      gate,
      body: (data) => {
        // A rotation lists only the paths: what is inside the files is the same, with another key.
        const files = ((data?.files ?? []) as unknown[]).filter((file): file is string => typeof file === "string");
        const skipped = (data?.skipped ?? []) as string[];
        return (
          <>
            <p>{t(data?.resumes ? "ans.k.rotateResume" : "ans.k.rotateBody")}</p>
            <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto pl-4">
              {files.map((file) => (
                <li key={file} className="list-disc font-mono text-code">
                  {file}
                </li>
              ))}
            </ul>
            {skipped.length ? <p className="text-ink-2">{t("ans.k.skipped", { names: skipped.join(", ") })}</p> : null}
            {never}
          </>
        );
      },
      done: t("ans.k.rotated", { env }),
      result: keep,
    },
    remove: {
      title: t("ans.k.removeTitle", { env }),
      request: { command: ["ansible", "key", "remove"], ...named, fixed: ["--yes"] },
      destructive: true,
      ownNotes: true,
      confirmLabel: t("ans.k.remove"),
      gate,
      body: (data) => {
        const files = Number(data?.encryptedFiles ?? row?.encryptedFiles ?? 0);
        return (
          <>
            <p>{files === 0 ? t("ans.k.removeNone") : files === 1 ? t("ans.k.removeOne") : t("ans.k.removeBody", { n: t("ans.k.nFiles", { n: files }) })}</p>
            {never}
          </>
        );
      },
      done: t("ans.k.removed", { env }),
    },
  };
  return <AnsibleOperation ask={asks[action]} onClose={(ran) => onClose(ran)} />;
}
