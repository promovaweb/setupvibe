/** The syntax of a playbook (spec 0110, T036). It reads the file and reaches no machine, so there is nothing to confirm: it starts by itself. */
import { useEffect, useRef } from "react";
import { useOperation } from "../../components/operation/useOperation.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { targetOptions, type Target } from "./ansible.ts";
import { AnsibleOperationView } from "./AnsibleOperation.tsx";

export function SyntaxDialog({ target, file, onClose }: { target: Target; file: string; onClose(): void }) {
  const { t } = useI18n();
  const request = { command: ["ansible", "playbook", "syntax"], args: [file], options: targetOptions(target) };
  const op = useOperation(request);
  const asked = useRef<string>(undefined);
  const plan = op.phase === "plan" ? op.planned?.id : undefined;
  useEffect(() => {
    if (!plan || asked.current === plan) return;
    asked.current = plan;
    op.confirm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);
  return (
    <AnsibleOperationView
      ask={{
        title: t("ans.p.syntaxOf", { file }),
        request,
        done: (data) => t(data?.valid === false ? "ans.p.syntaxBad" : "ans.p.syntaxOk"),
        partial: (data) => data?.valid === false,
        result: (data) =>
          data?.valid === false ? (
            <div className="flex flex-col gap-1">
              {data.line ? <p className="font-medium">{t("ans.p.syntaxAt", { line: String(data.line) })}</p> : null}
              <p className="font-mono text-code wrap-anywhere">{String(data.cause ?? "")}</p>
            </div>
          ) : null,
      }}
      op={op.phase === "plan" ? { ...op, phase: "starting" } : op}
      onClose={onClose}
    />
  );
}
