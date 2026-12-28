/** An open value of the files becomes a secret (spec 0109, T041): the plan shows the value leaving the file, and a value that Git already has says so. */
import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleFinding } from "../../lib/types.ts";
import { targetOptions, type Target } from "./ansible.ts";
import { AnsibleOperation } from "./AnsibleOperation.tsx";

export function ProtectDialog({ target, finding, onClose }: { target: Target; finding: AnsibleFinding & { name: string }; onClose(changed: boolean): void }) {
  const { t } = useI18n();
  const { name, file, line, inGit } = finding;
  const git = inGit ? (
    <Alert variant="warning" role="note">
      <TriangleAlert aria-hidden="true" />
      <AlertDescription>{t("ans.o.gitWarning")}</AlertDescription>
    </Alert>
  ) : null;
  return (
    <AnsibleOperation
      ask={{
        title: t("ans.o.protect", { name }),
        locked: true,
        request: { command: ["ansible", "secret", "protect"], args: [name], options: { ...targetOptions(target), file, line: String(line) } },
        body: git,
        done: t("ans.o.protected", { name }),
        result: () => git,
      }}
      onClose={onClose}
    />
  );
}
