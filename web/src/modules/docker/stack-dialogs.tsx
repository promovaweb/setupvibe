/**
 * Deploy and Remove dialogs for Docker Swarm stacks (spec 0088, T023).
 *
 * Wraps the shared `OperationDialog` with stack-specific plan options:
 * - Deploy: `--prune` Switch (off by default) that re-plans on toggle.
 * - Remove: `--delete-file` Switch (off by default) and mandatory stack-name
 *   confirmation input before the destructive button enables.
 * Any `warnings` returned in the plan (such as the Portainer notice) are
 * rendered automatically by `OperationDialog`.
 */
import { useMemo, useState } from "react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { useI18n } from "../../lib/i18n.tsx";

interface StackDeployDialogProps {
  name: string;
  onClose(changed: boolean): void;
}

export function StackDeployDialog({ name, onClose }: StackDeployDialogProps) {
  const { t } = useI18n();
  const [prune, setPrune] = useState(false);

  const ask = useMemo<OperationAsk>(
    () => ({
      title: t("dk.op.deploy", { name }),
      request: {
        command: ["docker", "stack", "deploy"],
        args: [name],
        options: (prune ? { prune: true } : {}) as Record<string, string | true>,
        fixed: ["--yes"],
      },
      done: t("dk.stack.deploy.done", { name }),
      planOption: {
        label: t("dk.stack.deploy.pruneLabel"),
        help: t("dk.stack.deploy.pruneHelp"),
        checked: prune,
        onChange: setPrune,
      },
    }),
    [name, prune, t],
  );

  return <OperationDialog ask={ask} onClose={(changed) => onClose(changed)} />;
}

interface StackRemoveDialogProps {
  name: string;
  onClose(changed: boolean): void;
}

export function StackRemoveDialog({ name, onClose }: StackRemoveDialogProps) {
  const { t } = useI18n();
  const [deleteFile, setDeleteFile] = useState(false);

  const ask = useMemo<OperationAsk>(
    () => ({
      title: t("dk.op.remove", { name }),
      request: {
        command: ["docker", "stack", "remove"],
        args: [name],
        options: (deleteFile ? { "delete-file": true } : {}) as Record<string, string | true>,
        fixed: ["--yes"],
      },
      warning: t("dk.w.stack", { name }),
      destructive: true,
      done: t("dk.stack.remove.done", { name }),
      planOption: {
        label: t("dk.stack.remove.deleteFileLabel"),
        help: t("dk.stack.remove.deleteFileHelp"),
        checked: deleteFile,
        onChange: setDeleteFile,
      },
      confirmName: {
        expected: name,
        label: t("dk.stack.remove.confirmLabel"),
        help: t("dk.stack.remove.confirmHelp", { name }),
        placeholder: t("dk.stack.remove.confirmPlaceholder", { name }),
      },
    }),
    [name, deleteFile, t],
  );

  return <OperationDialog ask={ask} onClose={(changed) => onClose(changed)} />;
}
