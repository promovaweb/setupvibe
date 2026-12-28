/** The keys of a project (spec 0109, T041): one region for each environment, with whether its key opens the files, when the last copy was made and what can be done. The key itself is never here. */
import { useState } from "react";
import { Download, KeyRound, Plus, RefreshCw, Trash2, Upload, type LucideIcon } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge, type Tone } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleKey } from "../../lib/types.ts";
import { CALLS, type AnsibleCalls } from "./ansible.ts";
import { KeyDialog, type KeyAction } from "./KeyDialog.tsx";
import { ReadFailure, useRead } from "./parts.tsx";

const ICONS: Record<KeyAction, LucideIcon> = { generate: Plus, register: KeyRound, export: Download, import: Upload, rotate: RefreshCw, remove: Trash2 };

function stateOf(row: AnsibleKey): [Tone, string] {
  if (row.state === "ok") return ["ok", "ok"];
  if (row.state === "wrong") return ["error", "wrong"];
  if (row.state === "missing") return ["error", "missing"];
  return row.stored ? ["ok", "ready"] : ["off", "none"];
}
/** What an environment can do with its key, the first action being the one it needs. */
export function keyActions(row: AnsibleKey): KeyAction[] {
  // A change cut in the middle only accepts to be finished.
  if (row.rotationPending) return ["rotate", "export"];
  if (!row.stored) return row.encryptedFiles ? ["register", "import"] : ["generate", "register", "import"];
  if (row.state === "wrong") return ["register", "import", "export", "remove"];
  return ["export", "rotate", "register", "import", "remove"];
}

interface KeysTabProps {
  project: string;
  calls?: AnsibleCalls;
  onChanged?(): void;
}

export function KeysTab({ project, calls = CALLS, onChanged }: KeysTabProps) {
  const { t, language } = useI18n();
  const [asked, setAsked] = useState<{ row: AnsibleKey; action: KeyAction }>();
  const keys = useRead(() => calls.read(project, "keys"), [project]);
  const rows = keys.data?.keys ?? [];
  if (keys.failed && !keys.data) return <ReadFailure refusal={keys.refusal} message={t("ans.k.error")} onRetry={keys.reload} />;
  return (
    <>
      <p className="measure text-sm text-ink-2">{t("ans.k.intro")}</p>
      <RegionState
        loading={keys.loading}
        failed={keys.failed}
        ready={keys.data !== undefined}
        empty={rows.length === 0}
        whenEmpty={<EmptyNote icon={KeyRound} title={t("ans.noInventory")} body={t("ans.noInventoryBody")} className="max-w-none" />}
        skeleton={
          <div className="grid gap-gutter lg:grid-cols-2">
            <Skeleton className="h-52 w-full" />
            <Skeleton className="h-52 w-full" />
          </div>
        }
        error={t("ans.k.error")}
        onRetry={keys.reload}
      >
        <div className="grid gap-gutter lg:grid-cols-2">
          {rows.map((row) => {
            const id = `sv-ans-key-${row.environment}`;
            const [tone, state] = stateOf(row);
            return (
              <Panel key={row.environment} aria-labelledby={id} className="flex flex-col">
                <PanelHeader id={id} title={row.environment} icon={KeyRound}>
                  <StatusBadge tone={tone}>{t(`ans.k.state.${state}`)}</StatusBadge>
                </PanelHeader>
                <div className="flex flex-1 flex-col gap-4 p-4">
                  <Facts
                    rows={[
                      [t("ans.k.files"), <span className="num">{row.encryptedFiles}</span>],
                      [t("ans.k.copy"), !row.stored ? null : row.exportedAt ? <span className="num">{dateTime(row.exportedAt, language)}</span> : t("ans.k.noCopy")],
                    ]}
                  />
                  {row.stored && !row.exportedAt && row.encryptedFiles ? <p className="text-sm text-warn">{t("ans.k.noCopyWarning")}</p> : null}
                  {row.rotationPending ? <ErrorNote message={t("ans.k.pending")} /> : null}
                  {row.locked.length ? (
                    <div className="flex flex-col gap-1 text-sm">
                      <p className="font-medium">{t("ans.k.locked")}</p>
                      <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto">
                        {row.locked.map((file) => (
                          <li key={file} className="font-mono text-code wrap-anywhere">
                            {file}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <div className="mt-auto flex flex-wrap gap-2">
                    {keyActions(row).map((action, index) => {
                      const Icon = ICONS[action];
                      return (
                        <Button key={action} variant={action === "remove" ? "danger" : index === 0 && tone !== "ok" ? "primary" : "outline"} onClick={() => setAsked({ row, action })}>
                          <Icon size={16} aria-hidden="true" />
                          {t(action === "rotate" && row.rotationPending ? "ans.k.finish" : `ans.k.${action}`)}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      </RegionState>
      {asked ? (
        <KeyDialog
          target={{ project, environment: asked.row.environment }}
          action={asked.action}
          row={asked.row}
          calls={calls}
          onClose={(changed) => {
            setAsked(undefined);
            if (!changed) return;
            keys.reload();
            onChanged?.();
          }}
        />
      ) : null}
    </>
  );
}
