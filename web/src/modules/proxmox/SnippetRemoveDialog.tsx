/**
 * Removal of a file of cloud-init (spec 0104, T031). The plan tells the
 * machines that use it; with any, the removal waits for the switch that sends
 * `force`, which is part of the request, so turning it asks another plan.
 */
import { useState } from "react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { useOperation } from "../../components/operation/useOperation.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxGuest, ProxmoxSnippet, ProxmoxSnippetUse } from "../../lib/types.ts";
import { snippetRemoveRequest } from "./files.ts";
import { guestNames, planField } from "./model.ts";
import { SnippetUsers, UncheckedNote } from "./SnippetDetail.tsx";
import { StorageOperationView, type StoragePhase } from "./StorageOperation.tsx";

export const REMOVE_WORDS = { allow: "pve.fl.force", allowHelp: "pve.fl.forceHelp", nothing: "pve.sg.nothing" };

/** What is lost, and who loses it. */
export function SnippetRemoveBody({ snippet, usedBy, unchecked }: { snippet: Pick<ProxmoxSnippet, "volume" | "node">; usedBy: readonly ProxmoxSnippetUse[]; /** Names of the machines whose configuration was not read. */ unchecked: string }) {
  const { t } = useI18n();
  return (
    <>
      <p>{t("pve.fl.removeLoss")}</p>
      <Facts
        stack
        rows={[
          [t("pve.fl.volume"), <span className="font-mono">{snippet.volume}</span>],
          [t("pve.node"), snippet.node],
          [t("pve.fl.usedBy"), <SnippetUsers usedBy={usedBy} />],
        ]}
      />
      {usedBy.length ? <p className="text-warn">{t("pve.fl.inUse")}</p> : null}
      <UncheckedNote names={unchecked} />
    </>
  );
}

interface SnippetRemoveDialogProps {
  connection: string;
  snippet: Pick<ProxmoxSnippet, "name" | "volume" | "storage" | "node">;
  guests: readonly Pick<ProxmoxGuest, "vmid" | "name">[];
  onClose(changed: boolean): void;
}

export function SnippetRemoveDialog({ connection, snippet, guests, onClose }: SnippetRemoveDialogProps) {
  const { t } = useI18n();
  const [force, setForce] = useState(false);
  const request = snippetRemoveRequest(connection, snippet, force);
  const op = useOperation(request);
  const usedBy = (planField(op.planned, "usedBy") as ProxmoxSnippetUse[] | undefined) ?? [];
  const unchecked = (planField(op.planned, "unchecked") as number[] | undefined) ?? [];
  const inUse = usedBy.length > 0;
  // What was read stays on the screen while the plan with the confirmation comes.
  const replanning = op.phase === "planning" && op.planned?.status === "planned" && inUse;
  const phase: StoragePhase =
    op.phase === "plan" || replanning ? "plan"
    : op.phase === "starting" || op.phase === "running" ? "working"
    : op.phase !== "done" ? op.phase
    : op.view?.status === "succeeded" ? "done"
    : "failed";
  return (
    <StorageOperationView
      title={t("pve.fl.removeOf", { name: snippet.name })}
      phase={phase}
      command={request}
      message={op.phase === "refused" ? op.planned?.result?.error?.message : (op.view?.result?.error?.message ?? op.error?.message)}
      done={t("pve.fl.removed", { name: snippet.name })}
      destructive
      force={inUse ? { on: force, onChange: setForce } : undefined}
      words={REMOVE_WORDS}
      replanning={replanning}
      seconds={op.seconds}
      onConfirm={() => op.confirm()}
      onRetry={op.retry}
      onClose={() => onClose(phase === "done" || phase === "failed")}
    >
      {phase === "plan" ? (
        <SnippetRemoveBody snippet={snippet} usedBy={usedBy} unchecked={guestNames(unchecked.map((vmid) => ({ vmid, name: guests.find((guest) => guest.vmid === vmid)?.name ?? null })), t)} />
      ) : undefined}
    </StorageOperationView>
  );
}
