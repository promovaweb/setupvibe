/**
 * The secrets of an environment (spec 0109, T041), never with a value: the
 * summary with the way to each problem, the grid of the full width whose row
 * opens the detail (`?secret=`), and the open values found in the files. An
 * environment without a key that works says what to do before anything else.
 */
import { useMemo, useState } from "react";
import { EllipsisVertical, FileSearch, KeySquare, PencilLine, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { DropdownMenu, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleFinding, AnsibleSecret } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, groupNames, keyNeed, NO_PLACES, scopeText, secretId, type AnsibleCalls, type Places, type Target } from "./ansible.ts";
import { KeyDialog, type KeyAction } from "./KeyDialog.tsx";
import { CARD_LINK, GRID_MENU, KeyNote, ReadFailure, Section, usePhone, useRead } from "./parts.tsx";
import { ProtectDialog } from "./ProtectDialog.tsx";
import { RemoveDialog } from "./RemoveDialog.tsx";
import { SecretDialog, ShowInTerminal, type SecretAsk } from "./SecretDialog.tsx";

interface SecretsTabProps {
  target: Target;
  calls?: AnsibleCalls;
  onChanged?(): void;
}
type Named = AnsibleFinding & { name: string };
type Asked = { kind: "secret"; ask: SecretAsk; environment?: string } | { kind: "remove"; secret: AnsibleSecret } | { kind: "protect"; finding: Named } | { kind: "key"; action: KeyAction };

export function SecretsTab({ target, calls = CALLS, onChanged }: SecretsTabProps) {
  const { t } = useI18n();
  const phone = usePhone();
  const url = useUrlState();
  const { project, environment } = target;
  const [asked, setAsked] = useState<Asked>();
  const secrets = useRead(() => calls.read(project, "secrets", { env: environment }), [project, environment]);
  const scan = useRead(() => calls.read(project, "secrets/scan"), [project]);
  const keys = useRead(() => calls.read(project, "keys"), [project]);
  // The groups and the machines only fill a list of choices: without Ansible the form offers every machine.
  const places = useRead(() => calls.read(project, "inventory", { env: environment }).then(({ groups, hosts }): Places => ({ groups: groupNames(groups), hosts: hosts.map((host) => host.name) }), () => NO_PLACES), [project, environment]);

  const data = secrets.data?.environment === environment ? secrets.data : undefined;
  const all = data?.secrets ?? [];
  const missing = all.filter((secret) => secret.missingIn.length > 0);
  const onlyMissing = url.get("filter") === "missing";
  const rows = onlyMissing ? missing : all;
  // A finding outside the inventories, such as a playbook, belongs to every environment.
  const findings = (scan.data?.findings ?? []).filter((finding) => finding.environment === null || finding.environment === environment);
  const row = keys.data?.keys.find((key) => key.environment === environment);
  const need = keyNeed(data?.key, row);
  const open = rows.find((secret) => secretId(secret) === url.get("secret"));
  const label = t("ans.s.of", { env: environment });
  const href = (secret: AnsibleSecret) => url.href({ secret: secretId(secret) });
  const places_ = (secret: AnsibleSecret) => (secret.usedIn.length === 0 ? t("ans.s.noPlace") : secret.usedIn.length === 1 ? t("ans.s.onePlace") : t("ans.s.places", { n: secret.usedIn.length }));
  const lacks = (secret: AnsibleSecret) => (secret.missingIn.length ? <Meta items={secret.missingIn} className="text-warn" /> : <span className="text-ink-2">{t("ans.s.nowhere")}</span>);
  const reload = () => {
    secrets.reload();
    scan.reload();
    keys.reload();
    onChanged?.();
  };
  const close = (changed: boolean) => {
    setAsked(undefined);
    if (changed) reload();
  };
  const menu = (secret: AnsibleSecret) => (
    <DropdownMenu
      label={t("mod.actionsOf", { name: secret.name })}
      trigger={<EllipsisVertical size={16} aria-hidden="true" />}
      items={[
        { label: t("ans.s.change"), icon: PencilLine, onSelect: () => setAsked({ kind: "secret", ask: { name: secret.name, scope: secret.scope ?? undefined, change: true } }) },
        { label: t("ans.remove"), icon: Trash2, onSelect: () => setAsked({ kind: "remove", secret }) },
      ]}
    />
  );
  const columns = useMemo<GridColumn<AnsibleSecret>[]>(
    () => [
      { id: "name", header: "ID", accessorKey: "name", grow: true, cell: (cell) => <span className="inline-block min-w-32 font-mono text-code wrap-anywhere">{cell.row.original.name}</span> },
      { id: "scope", header: t("ans.scope"), accessorFn: (secret) => scopeText(secret.scope, t), nowrap: true },
      { id: "usedIn", header: t("ans.s.usedIn"), accessorFn: (secret) => secret.usedIn.length, nowrap: true, cell: (cell) => places_(cell.row.original) },
      { id: "missingIn", header: t("ans.s.missingIn"), accessorFn: (secret) => secret.missingIn.length, cell: (cell) => lacks(cell.row.original) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  );
  const create = (
    <Button variant="primary" onClick={() => setAsked({ kind: "secret", ask: {} })}>
      <Plus size={16} aria-hidden="true" />
      {t("ans.s.new")}
    </Button>
  );
  const goTo = (id: string) => () => document.getElementById(id)?.scrollIntoView?.({ block: "start" });

  if (secrets.failed && !data) return <ReadFailure refusal={secrets.refusal} message={t("ans.s.error")} onRetry={reload} />;
  const listId = "sv-ans-secrets";
  const openId = "sv-ans-open";
  return (
    <>
      {need === "none" ? null : <KeyNote need={need} onKey={(action) => setAsked({ kind: "key", action })} />}
      {data && (all.length || findings.length) ? (
        <SummaryStrip
          label={t("ans.s.summary")}
          figures={[
            { label: t("ans.s.count"), value: all.length, icon: KeySquare, href: url.href({ filter: null, secret: null }) },
            { label: t("ans.s.missing"), value: missing.length, tone: missing.length ? "warn" : undefined, href: url.href({ filter: "missing", secret: null }) },
            { label: t("ans.s.open"), value: scan.data ? findings.length : "—", icon: FileSearch, tone: findings.length ? "warn" : undefined },
          ]}
          aside={
            findings.length ? (
              <Button onClick={goTo(openId)}>
                <ShieldCheck size={16} aria-hidden="true" />
                {t("ans.o.list")}
              </Button>
            ) : undefined
          }
        />
      ) : null}
      <div className="flex min-w-0 flex-col gap-gutter xl:flex-row xl:items-start">
        <Panel aria-labelledby={listId} className="h-auto w-full min-w-0 flex-1">
          <PanelHeader id={listId} title={label} icon={KeySquare}>
            <div className="flex flex-wrap items-center gap-2">
              {onlyMissing ? (
                <Button asChild>
                  <Link href={url.href({ filter: null })}>{t("ans.s.all")}</Link>
                </Button>
              ) : null}
              {data && need === "none" && all.length ? create : null}
            </div>
          </PanelHeader>
          <div className={rows.length && !phone ? "pt-3" : "p-4"}>
            <RegionState
              loading={secrets.loading}
              failed={secrets.failed}
              ready={data !== undefined}
              empty={rows.length === 0}
              skeleton={<GridSkeleton columns={4} rows={4} />}
              error={t("ans.s.error")}
              onRetry={reload}
              whenEmpty={
                onlyMissing && all.length ? (
                  <EmptyNote framed={false} icon={ShieldCheck} title={t("ans.s.noneMissing")} body={t("ans.s.noneMissingBody", { env: environment })} />
                ) : (
                  <EmptyNote framed={false} icon={KeySquare} title={t("ans.s.none")} body={t("ans.s.noneBody")} action={need === "none" ? create : undefined} />
                )
              }
            >
              {phone ? (
                <ul aria-label={label} className="-m-4 mt-0 flex flex-col border-t border-rule">
                  {rows.map((secret) => (
                    <li key={secretId(secret)} className="relative flex items-start justify-between gap-2 border-b border-rule px-4 py-3 last:border-b-0">
                      <div className="flex min-w-0 flex-col gap-1">
                        <Link href={href(secret)} className={`${CARD_LINK} font-mono text-code`}>
                          {secret.name}
                        </Link>
                        <Meta className="text-sm text-ink-2" items={[scopeText(secret.scope, t), places_(secret)]} />
                        {secret.missingIn.length ? <p className="text-sm text-warn">{`${t("ans.s.missingIn")} ${secret.missingIn.join(", ")}`}</p> : null}
                      </div>
                      <div className="relative z-10 shrink-0">{menu(secret)}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <DataGrid<AnsibleSecret> flush className={`${GRID_MENU} mt-0`} label={label} columns={columns} rows={rows} rowId={secretId} activeId={open && secretId(open)} href={href} link="name" actions={menu} actionsLabel={t("mod.actions")} />
              )}
            </RegionState>
          </div>
        </Panel>
        {open ? (
          <DetailPanel
            title={open.name}
            icon={KeySquare}
            closeHref={url.href({ secret: null })}
            closeLabel={t("ans.s.close", { name: open.name })}
            footer={
              <>
                <Button onClick={() => setAsked({ kind: "secret", ask: { name: open.name, scope: open.scope ?? undefined, change: true } })}>{t("ans.s.change")}</Button>
                <Button variant="danger" onClick={() => setAsked({ kind: "remove", secret: open })}>
                  {t("ans.remove")}
                </Button>
              </>
            }
          >
            <div className="flex flex-col gap-4">
              {open.opened ? null : <StatusBadge tone="error">{t("ans.s.locked")}</StatusBadge>}
              <Facts
                stack
                rows={[
                  [t("ans.scope"), scopeText(open.scope, t)],
                  [t("ans.s.file"), open.file && <span className="font-mono text-code wrap-anywhere">{open.file}</span>],
                  [t("ans.s.variable"), <span className="font-mono text-code wrap-anywhere">{open.variable}</span>],
                ]}
              />
              <Section title={t("ans.s.usedIn")}>
                {open.usedIn.length ? (
                  <ul className="flex flex-col gap-1">
                    {open.usedIn.map((place) => (
                      <li key={`${place.file}:${place.line}`} className="font-mono text-code wrap-anywhere">{`${place.file}:${place.line}`}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-ink-2">{t("ans.s.noPlace")}</p>
                )}
              </Section>
              <Section title={t("ans.s.missingIn")}>
                {open.missingIn.length ? (
                  <div className="flex flex-wrap gap-2">
                    {open.missingIn.map((name) => (
                      <Button key={name} onClick={() => setAsked({ kind: "secret", ask: { name: open.name, scope: open.scope ?? undefined }, environment: name })}>
                        <Plus size={16} aria-hidden="true" />
                        {t("ans.s.createIn", { env: name })}
                      </Button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-ink-2">{t("ans.s.nowhere")}</p>
                )}
                {open.unknownIn.length ? <p className="text-sm text-ink-2">{t("ans.s.unknown", { names: open.unknownIn.join(", ") })}</p> : null}
              </Section>
              {open.opened ? <ShowInTerminal target={target} name={open.name} scope={open.scope} /> : null}
            </div>
          </DetailPanel>
        ) : null}
      </div>
      <Panel aria-labelledby={openId} className="h-auto">
        <PanelHeader id={openId} title={t("ans.o.list")} icon={FileSearch}>
          <Button onClick={scan.reload} disabled={scan.loading}>
            <RefreshCw size={16} aria-hidden="true" />
            {t("ans.o.again")}
          </Button>
        </PanelHeader>
        <div className="flex flex-col gap-3 p-4">
          <RegionState
            loading={scan.loading}
            failed={scan.failed}
            ready={scan.data !== undefined}
            empty={findings.length === 0}
            skeleton={<Skeleton className="h-16 w-full" />}
            error={t("ans.o.error")}
            onRetry={scan.reload}
            whenEmpty={<EmptyNote framed={false} icon={ShieldCheck} title={t("ans.o.none")} body={t("ans.o.noneBody")} />}
          >
            <p className="measure text-sm text-ink-2">{t("ans.o.body")}</p>
            <ul aria-label={t("ans.o.list")} className="flex flex-col rounded-md border border-rule">
              {findings.map((finding) => (
                <li key={`${finding.file}:${finding.line}:${finding.name}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-rule px-3 py-3 last:border-b-0">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="font-mono text-code font-medium wrap-anywhere">{`${finding.file}:${finding.line}`}</span>
                    <Meta className="text-sm text-ink-2" items={[finding.name && <span className="font-mono text-code">{finding.name}</span>, t(`ans.o.${finding.reason}`)]} />
                    {finding.fix && finding.name ? null : <p className="measure text-sm text-ink-2">{t("ans.o.byHand")}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {finding.inGit ? <StatusBadge tone="warn">{t("ans.o.inGit")}</StatusBadge> : null}
                    {finding.fix && finding.name ? (
                      <Button disabled={need !== "none"} onClick={() => setAsked({ kind: "protect", finding: finding as Named })}>
                        <ShieldCheck size={16} aria-hidden="true" />
                        {t("ans.o.protect", { name: finding.name })}
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </RegionState>
        </div>
      </Panel>
      {asked?.kind === "secret" ? (
        <SecretDialog target={{ project, environment: asked.environment ?? environment }} places={asked.environment ? NO_PLACES : places.data} known={asked.environment ? [] : all} ask={asked.ask} calls={calls} onClose={close} />
      ) : null}
      {asked?.kind === "remove" ? <RemoveDialog removal={{ kind: "secret", secret: asked.secret, target }} onClose={close} /> : null}
      {asked?.kind === "protect" ? <ProtectDialog target={target} finding={asked.finding} onClose={close} /> : null}
      {asked?.kind === "key" ? <KeyDialog target={target} action={asked.action} row={row} calls={calls} onClose={close} /> : null}
    </>
  );
}
