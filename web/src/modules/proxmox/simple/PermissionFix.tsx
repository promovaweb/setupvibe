/**
 * First block of `/proxmox` when a token signs in without permission (spec
 * 0121): what is missing in one sentence, the choice between view only
 * (`PVEAuditor`) and manage (`PVEAdmin`), the exact command with the token
 * ID filled in and a copy button, the same path in the Proxmox panel and a
 * button to check again. When the token is privilege separated and its user
 * has no permission either, it says so and the command covers both. The
 * token ID is not a secret; its value never shows.
 */
import { useState } from "react";
import { Eye, KeyRound, RefreshCw, Settings2 } from "lucide-react";
import { Button } from "../../../components/ui/button.tsx";
import { CopyCommand } from "../../../components/ui/copy.tsx";
import { Segmented } from "../../../components/ui/misc.tsx";
import { useSimpleText } from "./messages.ts";
import { grantCommands, type AccessRole, type SimpleServer } from "./model.ts";

interface PermissionFixProps {
  server: SimpleServer;
  /** The role chosen first; view only by default, the smallest permission that lists everything. */
  initialRole?: AccessRole;
  onCheck?(): void;
  checking?: boolean;
}

export function PermissionFix({ server, initialRole = "PVEAuditor", onCheck, checking }: PermissionFixProps) {
  const { s } = useSimpleText();
  const [role, setRole] = useState<AccessRole>(initialRole);
  const gap = server.permission;
  if (!gap) return null;
  const id = `sv-pve-perm-${server.name}`;
  return (
    <section aria-labelledby={id} data-permission-fix="" className="flex flex-col gap-5 rounded-lg border border-warn-line bg-raised p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-md border border-warn-line bg-warn-soft text-warn">
          <KeyRound size={18} />
        </span>
        <div className="min-w-0">
          <h2 id={id} className="font-display text-lg leading-6 font-bold break-words">
            {s("perm.title", { name: server.name })}
          </h2>
          <p className="measure mt-1 text-ink-2">
            {(() => {
              const [before, after] = s("perm.body", { token: gap.tokenId }).split(gap.tokenId);
              return (
                <>
                  {before}
                  <code className="font-mono text-sm text-ink">{gap.tokenId}</code>
                  {after}
                </>
              );
            })()}
          </p>
          {gap.userMissing ? <p className="measure mt-2 text-sm text-ink-2">{s("perm.user", { user: gap.user })}</p> : null}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{s("perm.choice")}</span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Segmented<AccessRole>
            label={s("perm.choice")}
            value={role}
            onChange={setRole}
            options={[
              { value: "PVEAuditor", label: s("perm.view"), icon: Eye },
              { value: "PVEAdmin", label: s("perm.manage"), icon: Settings2 },
            ]}
          />
          <p className="text-sm text-ink-2">{s(role === "PVEAuditor" ? "perm.viewHint" : "perm.manageHint")}</p>
        </div>
      </div>

      <div className="grid gap-x-8 gap-y-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="text-sm font-medium">{s("perm.byShell")}</h3>
          {grantCommands(gap, role).map((command) => (
            <CopyCommand key={command} command={command} label={s("perm.byShell")} />
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="text-sm font-medium">{s("perm.byPanel")}</h3>
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-ink-2 marker:text-muted">
            <li>{s("perm.step1")}</li>
            <li>{s("perm.step2")}</li>
            <li>{s("perm.step3", { token: gap.tokenId, role })}</li>
            {gap.userMissing ? <li>{s("perm.step3user", { user: gap.user })}</li> : null}
          </ol>
        </div>
      </div>

      <div>
        <Button variant="primary" busy={checking} onClick={onCheck}>
          <RefreshCw size={16} aria-hidden="true" />
          {s("perm.check")}
        </Button>
      </div>
    </section>
  );
}
