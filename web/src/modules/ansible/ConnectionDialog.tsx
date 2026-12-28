/** The test of the connection (spec 0109, T040) with every machine, a group or one, and the reading of what one machine is: Ansible goes in by SSH and nothing changes there. */
import { TriangleAlert } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge, type Tone } from "../../components/state/StatusBadge.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleHostCheck, AnsibleHostFacts } from "../../lib/types.ts";
import { commandIn, resultData, targetOptions, type AnsibleData, type Target } from "./ansible.ts";
import { AnsibleOperation } from "./AnsibleOperation.tsx";

const TONES: Record<AnsibleHostCheck["status"], Tone> = { reached: "ok", refused: "error", down: "error", failed: "error" };

export function CheckBadge({ check }: { check: Pick<AnsibleHostCheck, "status"> }) {
  const { t } = useI18n();
  return <StatusBadge tone={TONES[check.status]}>{t(`ans.c.${check.status}`)}</StatusBadge>;
}

export const checksOf = (data: AnsibleData | undefined) => (Array.isArray(data?.hosts) ? (data.hosts as AnsibleHostCheck[]) : []);
type IdentityWarnings = Array<{ file: string; line: number }>;

/** Each machine with its state and, when it was not reached, what to do and what Ansible said. */
export function CheckList({ data }: { data: AnsibleData | undefined }) {
  const { t } = useI18n();
  const checks = [...checksOf(data)].sort((a, b) => Number(a.status === "reached") - Number(b.status === "reached") || a.host.localeCompare(b.host));
  return (
    <>
      <ul aria-label={t("ans.c.result")} className="flex flex-col rounded-md border border-rule">
        {checks.map((check) => {
          const forget = check.reason === "identity-changed" ? /ssh-keygen -R (?:"[^"]+"|\S+)/.exec(check.solution ?? "")?.[0] : undefined;
          return (
            <li key={check.host} className="flex flex-col gap-1.5 border-b border-rule px-3 py-2.5 last:border-b-0">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="font-mono text-code font-medium">{check.host}</span>
                <CheckBadge check={check} />
              </div>
              {check.reason ? <p className="text-sm">{t(`ans.c.${check.reason}`)}</p> : null}
              {forget ? <CopyCommand command={forget} /> : null}
              {check.message ? <p className="font-mono text-xs text-ink-2">{check.message}</p> : null}
            </li>
          );
        })}
      </ul>
      {((data?.warnings ?? []) as IdentityWarnings).map((warning) => (
        <Alert key={`${warning.file}:${warning.line}`} variant="warning" role="note">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{t("ans.c.identityOff", { place: `${warning.file}:${warning.line}` })}</AlertDescription>
        </Alert>
      ))}
    </>
  );
}

interface ConnectionDialogProps {
  target: Target;
  /** Machine or group to test; without it, the whole environment. */
  limit?: string;
  /** The result, when the test ran. */
  onClose(checks: AnsibleHostCheck[]): void;
}

export function ConnectionDialog({ target, limit, onClose }: ConnectionDialogProps) {
  const { t } = useI18n();
  return (
    <AnsibleOperation
      ask={{
        title: limit ? t("ans.c.one", { name: limit }) : t("ans.c.title", { env: target.environment }),
        request: { command: ["ansible", "ping"], options: { ...targetOptions(target), ...(limit ? { limit } : {}) } },
        body: <p>{t("ans.c.intro")}</p>,
        confirmLabel: t("ans.c.go"),
        done: (data) => t("ans.c.count", { n: Number(data?.reached ?? 0), total: checksOf(data).length }),
        partial: (data) => checksOf(data).length > 0,
        result: (data) => <CheckList data={data} />,
      }}
      onClose={(_changed, view) => onClose(checksOf(resultData(view)))}
    />
  );
}

export function HostFacts({ facts }: { facts: AnsibleHostFacts | undefined }) {
  const { t, language } = useI18n();
  if (!facts) return null;
  const size = (value: number) => bytes(value, language);
  return (
    <Facts
      columns
      rows={[
        [t("ans.i.system"), [facts.system, facts.version].filter(Boolean).join(" ")],
        [t("ans.i.kernel"), facts.kernel && <span className="font-mono text-code">{facts.kernel}</span>],
        [t("ans.i.processor"), [facts.processor, facts.architecture].filter(Boolean).join(", ")],
        [t("ans.i.cores"), facts.cores && <span className="num">{facts.cores}</span>],
        [t("ans.i.memory"), facts.memoryBytes === null || facts.memoryFreeBytes === null ? null : <span className="num">{t("ans.i.of", { free: size(facts.memoryFreeBytes), total: size(facts.memoryBytes) })}</span>],
        ...facts.disks.map((disk) => [t("ans.i.disk", { mount: disk.mount }), <span className="num">{t("ans.i.of", { free: size(disk.freeBytes), total: size(disk.sizeBytes) })}</span>] as const),
        [t("ans.i.addresses"), facts.addresses.length ? <span className="font-mono text-code wrap-anywhere">{facts.addresses.join(", ")}</span> : null],
        ["Python", facts.python && <span className="font-mono text-code">{facts.python}</span>],
      ]}
    />
  );
}

export function FactsDialog({ target, host, onClose }: { target: Target; host: string; onClose(): void }) {
  const { t } = useI18n();
  return (
    <AnsibleOperation
      ask={{
        title: t("ans.i.title", { name: host }),
        request: { command: ["ansible", "facts"], args: [host], options: targetOptions(target) },
        body: <p>{t("ans.i.intro")}</p>,
        confirmLabel: t("ans.i.go"),
        done: t("ans.i.done"),
        result: (data) => <HostFacts facts={data?.facts as AnsibleHostFacts | undefined} />,
      }}
      onClose={() => onClose()}
    />
  );
}
