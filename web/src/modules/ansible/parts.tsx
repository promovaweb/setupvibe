/** Pieces the pages and the dialogs of Ansible share (spec 0109): the reads with their failure, the difference of a file and the notes about what is missing. */
import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { Download, FolderX, KeyRound, PackageX, Plus, RefreshCw } from "lucide-react";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { ErrorNote } from "../../components/ui/misc.tsx";
import { useResource, type Resource } from "../../features/dashboard/useResource.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleFileChange } from "../../lib/types.ts";
import { commandIn, groupNames, installOf, NO_PLACES, refusalOf, refusalText, type AnsibleCalls, type KeyNeed, type Places, type Refusal, type Target } from "./ansible.ts";
import type { KeyAction } from "./KeyDialog.tsx";

const PHONE = "(max-width: 40rem)";
/** True under 40rem, or in the query given; false where the browser cannot answer. */
export function usePhone(narrow = PHONE): boolean {
  return useSyncExternalStore(
    (listener) => {
      const query = typeof matchMedia === "function" ? matchMedia(narrow) : undefined;
      query?.addEventListener?.("change", listener);
      return () => query?.removeEventListener?.("change", listener);
    },
    () => (typeof matchMedia === "function" ? matchMedia(narrow).matches : false),
  );
}

export interface Read<T> extends Resource<T> {
  /** Why the last read failed. */
  refusal?: Refusal;
}
/** A read that also keeps why it failed. */
export function useRead<T>(load: () => Promise<T>, deps: readonly unknown[]): Read<T> {
  const refusal = useRef<Refusal | undefined>(undefined);
  const resource = useResource(async () => {
    try {
      const answer = await load();
      refusal.current = undefined;
      return answer;
    } catch (cause) {
      refusal.current = refusalOf(cause);
      throw cause;
    }
  }, deps);
  return { ...resource, refusal: refusal.current };
}

/** The groups and the machines an environment has. They only fill a list of choices: without Ansible the form offers every machine. */
export const readPlaces = (calls: AnsibleCalls, { project, environment }: Target): Promise<Places> =>
  calls.read(project, "inventory", { env: environment }).then(({ groups, hosts }) => ({ groups: groupNames(groups), hosts: hosts.map((host) => host.name) }), () => NO_PLACES);

/** The link that covers a whole card. */
export const CARD_LINK = "font-medium wrap-anywhere text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus";

/** Ansible is not on this machine: the command that installs it. */
export function AnsibleMissing({ install, onRetry }: { install: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <EmptyNote
      icon={PackageX}
      title={t("ans.missing")}
      className="max-w-none"
      body={
        <div className="flex flex-col gap-2">
          <p>{t("ans.missingBody")}</p>
          <CopyCommand command={commandIn(install) ?? install} />
        </div>
      }
      action={
        onRetry ? (
          <Button onClick={onRetry}>
            <RefreshCw size={16} aria-hidden="true" />
            {t("app.retry")}
          </Button>
        ) : undefined
      }
    />
  );
}

/** Why a region has nothing to show: Ansible missing, or what failed, with the way to try again. */
export function ReadFailure({ refusal, message, onRetry, className }: { refusal?: Refusal; message: string; onRetry(): void; className?: string }) {
  const { t } = useI18n();
  const install = installOf(refusal);
  if (install) return <AnsibleMissing install={install} onRetry={onRetry} />;
  const known = refusalText(refusal ?? {}, t);
  return <ErrorNote message={message} hint={refusal?.details || refusal?.code === "config" ? known.title : undefined} retryLabel={t("app.retry")} onRetry={onRetry} className={className} />;
}

export function FolderGone({ path, onPoint, onRemove }: { path: string; onPoint(): void; onRemove(): void }) {
  const { t } = useI18n();
  return (
    <EmptyNote
      icon={FolderX}
      title={t("ans.gone")}
      body={t("ans.goneBody", { path })}
      className="max-w-none"
      action={
        <>
          <Button variant="primary" onClick={onPoint}>
            {t("ans.point")}
          </Button>
          <Button variant="danger" onClick={onRemove}>
            {t("ans.takeOut")}
          </Button>
        </>
      }
    />
  );
}

const KEY_ACTIONS: Record<Exclude<KeyNeed, "none">, KeyAction[]> = { new: ["generate", "register"], missing: ["register", "import"], wrong: ["register", "import"] };
const KEY_ICONS = { generate: Plus, register: KeyRound, import: Download };
/** An environment without a key that works: what that means and what can be done. */
export function KeyNote({ need, onKey }: { need: Exclude<KeyNeed, "none">; onKey(action: KeyAction): void }) {
  const { t } = useI18n();
  return (
    <EmptyNote
      icon={KeyRound}
      title={t(`ans.k.${need}`)}
      body={t(`ans.k.${need}Body`)}
      className="max-w-none"
      action={KEY_ACTIONS[need].map((action, index) => {
        const Icon = KEY_ICONS[action as keyof typeof KEY_ICONS];
        return (
          <Button key={action} variant={index ? "outline" : "primary"} onClick={() => onKey(action)}>
            <Icon size={16} aria-hidden="true" />
            {t(`ans.k.${action}`)}
          </Button>
        );
      })}
    />
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h3 className="text-sm font-medium">{title}</h3>
      {children}
    </section>
  );
}

const lineTone = (line: string) => (line.startsWith("@@") ? "text-ink-2" : line.startsWith("+") ? "text-ok" : line.startsWith("-") ? "text-error" : undefined);
/** A grid with a menu in each row: while one is open the box does not cut it, and it stays over the rows below. */
export const GRID_MENU = "has-[[role=menu]]:overflow-visible [&_td:has([role=menu])]:z-10 [&_[role=menuitem]]:whitespace-nowrap";
/** What changes in one file, line by line, with the secrets masked: a box that scrolls and that the keyboard reaches. */
export function FileDifference({ file }: { file: AnsibleFileChange }) {
  const { t } = useI18n();
  return (
    <section className="flex min-w-0 flex-col gap-1.5">
      <h3 className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm">
        <span className="font-mono text-code wrap-anywhere">{file.path}</span>
        <span className="text-ink-2">{t(`ans.w.${file.action}`)}</span>
        {file.encrypted ? <span className="text-ink-2">{t("ans.w.encrypted")}</span> : null}
      </h3>
      <div role="region" aria-label={t("ans.w.diff", { path: file.path })} tabIndex={0} className="max-h-56 overflow-auto rounded-md border border-rule bg-paper px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <pre className="w-max font-mono text-xs leading-5">
          {file.diff.trimEnd().split("\n").map((line, index) => (
            <span key={index} className={cn("block", lineTone(line))}>
              {`${line}\n`}
            </span>
          ))}
        </pre>
      </div>
    </section>
  );
}
