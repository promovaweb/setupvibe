/**
 * One secret of an environment, as a full page
 * (`/ansible/:project/:environment/secrets/:secret`, spec 0111, Lote U4),
 * never with its value: who it applies to, its file, where it is used and
 * where it is missing. When the same name is in more than one scope, the scope
 * comes before it in the path, and the address without it offers each one.
 */
import { useState } from "react";
import { ArrowLeft, KeySquare, PencilLine, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useRoute } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, enter, PageHeader } from "../../components/shell/PageHeader.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleSecret } from "../../lib/types.ts";
import { decodeSegment, listState } from "../../lib/url.ts";
import { DetailSkeleton } from "../proxmox/DetailSkeleton.tsx";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, NO_PLACES, scopeText, type AnsibleCalls, type Target } from "./ansible.ts";
import { ReadFailure, readPlaces, useRead } from "./parts.tsx";
import { Missing, PlaceBody, usePlace } from "./place.tsx";
import { RemoveDialog } from "./RemoveDialog.tsx";
import { SCOPED_SECRET_ROUTE, SECRET_ROUTE, secretHref, secretScope, tabHref } from "./routes.ts";
import { SecretDialog, ShowInTerminal } from "./SecretDialog.tsx";

type Params = { project: string; environment: string; secret: string };
/** Another value here, the same secret in an environment that lacks it, or its removal. */
type Asked = { kind: "change" } | { kind: "create"; environment: string } | { kind: "remove" };

export function SecretPage({ calls = CALLS }: { calls?: AnsibleCalls }) {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const [, plain] = useRoute<Params>(SECRET_ROUTE);
  const [, scoped] = useRoute<Params & { scope: string }>(SCOPED_SECRET_ROUTE);
  const params = scoped ?? plain;
  const target: Target = { project: decodeSegment(params?.project), environment: decodeSegment(params?.environment) };
  const { project, environment } = target;
  const name = decodeSegment(params?.secret);
  const scope = scoped ? decodeSegment(scoped.scope) : undefined;
  const [asked, setAsked] = useState<Asked>();
  const place = usePlace(calls, project);
  const secrets = useRead(() => calls.read(project, "secrets", { env: environment }), [project, environment]);
  const places = useRead(() => readPlaces(calls, target), [project, environment]);
  const all = secrets.data?.secrets ?? [];
  const found = all.filter((entry) => entry.name === name && (scope === undefined || secretScope(entry) === scope));
  const secret = found.length === 1 || scope !== undefined ? found[0] : undefined;
  const list = tabHref(target, "secrets");

  const close = (changed: boolean) => {
    const removed = asked?.kind === "remove";
    setAsked(undefined);
    if (!changed) return;
    if (removed) navigate(list, { state: listState() });
    else secrets.reload();
  };

  return (
    <>
      <PageHeader
        title={name}
        icon={KeySquare}
        meta={
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
            {secret && !secret.opened ? <StatusBadge tone="error">{t("ans.s.locked")}</StatusBadge> : null}
            <Meta items={[project, environment]} />
          </div>
        }
        actions={
          <>
            <Button asChild className="pointer-coarse:min-h-11 pointer-coarse:min-w-11">
              <Link href={list} state={listState()}>
                <ArrowLeft size={16} aria-hidden="true" />
                <ActionText>{t("ans.dt.back")}</ActionText>
              </Link>
            </Button>
            {secret ? (
              <>
                <Button onClick={() => setAsked({ kind: "change" })}>
                  <PencilLine size={16} aria-hidden="true" />
                  <ActionText>{t("ans.s.change")}</ActionText>
                </Button>
                <Button variant="danger" onClick={() => setAsked({ kind: "remove" })}>
                  <Trash2 size={16} aria-hidden="true" />
                  <ActionText>{t("ans.remove")}</ActionText>
                </Button>
              </>
            ) : null}
            <Button onClick={secrets.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("ans.reload")}</ActionText>
            </Button>
          </>
        }
      />
      <PlaceBody target={target} place={place}>
        {secret ? (
          <SecretBody target={target} secret={secret} onCreate={(where) => setAsked({ kind: "create", environment: where })} />
        ) : found.length ? (
          <SecretChoice target={target} found={found} all={all} />
        ) : secrets.data ? (
          <Missing title={t("ans.dt.noSecret")} body={t("ans.dt.noSecretBody", { name, env: environment })} href={list} state={listState()} action={t("ans.dt.backToSecrets")} />
        ) : secrets.failed ? (
          <ReadFailure refusal={secrets.refusal} message={t("ans.s.error")} onRetry={secrets.reload} />
        ) : (
          <DetailSkeleton />
        )}
      </PlaceBody>
      {secret && asked?.kind === "change" ? <SecretDialog target={target} places={places.data} known={all} ask={{ name, scope: secret.scope ?? undefined, change: true }} calls={calls} onClose={close} /> : null}
      {secret && asked?.kind === "create" ? <SecretDialog target={{ project, environment: asked.environment }} places={NO_PLACES} ask={{ name, scope: secret.scope ?? undefined }} calls={calls} onClose={close} /> : null}
      {secret && asked?.kind === "remove" ? <RemoveDialog removal={{ kind: "secret", secret, target }} onClose={close} /> : null}
    </>
  );
}

function SecretBody({ target, secret, onCreate }: { target: Target; secret: AnsibleSecret; onCreate(environment: string): void }) {
  const { t } = useI18n();
  return (
    <>
      <Panel aria-labelledby="sv-ans-secret-facts" style={enter(1)} className="enter-rise h-auto">
        <PanelHeader id="sv-ans-secret-facts" title={t("ans.dt.details")} icon={KeySquare} />
        <div className="flex flex-col gap-4 p-4">
          <Facts
            columns
            rows={[
              [t("ans.scope"), scopeText(secret.scope, t)],
              [t("ans.s.file"), secret.file && <span className="font-mono text-code wrap-anywhere">{secret.file}</span>],
              [t("ans.s.variable"), <span className="font-mono text-code wrap-anywhere">{secret.variable}</span>],
            ]}
          />
          {secret.opened ? <ShowInTerminal target={target} name={secret.name} scope={secret.scope} /> : null}
        </div>
      </Panel>
      <div style={enter(2)} className="enter-rise grid min-w-0 items-start gap-gutter lg:grid-cols-2">
        <Panel aria-labelledby="sv-ans-secret-used" className="h-auto">
          <PanelHeader id="sv-ans-secret-used" title={t("ans.s.usedIn")} />
          <div className="p-4">
            {secret.usedIn.length ? (
              <ul className="flex flex-col gap-1">
                {secret.usedIn.map((use) => (
                  <li key={`${use.file}:${use.line}`} className="font-mono text-code wrap-anywhere">{`${use.file}:${use.line}`}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-2">{t("ans.s.noPlace")}</p>
            )}
          </div>
        </Panel>
        <Panel aria-labelledby="sv-ans-secret-missing" className="h-auto">
          <PanelHeader id="sv-ans-secret-missing" title={t("ans.s.missingIn")} />
          <div className="flex flex-col gap-2 p-4">
            {secret.missingIn.length ? (
              <div className="flex flex-wrap gap-2">
                {secret.missingIn.map((environment) => (
                  <Button key={environment} onClick={() => onCreate(environment)}>
                    <Plus size={16} aria-hidden="true" />
                    {t("ans.s.createIn", { env: environment })}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-2">{t("ans.s.nowhere")}</p>
            )}
            {secret.unknownIn.length ? <p className="text-sm text-ink-2">{t("ans.s.unknown", { names: secret.unknownIn.join(", ") })}</p> : null}
          </div>
        </Panel>
      </div>
    </>
  );
}

/** The address has only a name that is in more than one scope: each one, to choose. */
function SecretChoice({ target, found, all }: { target: Target; found: readonly AnsibleSecret[]; all: readonly AnsibleSecret[] }) {
  const { t } = useI18n();
  const id = "sv-ans-secret-choice";
  return (
    <Panel aria-labelledby={id} style={enter(1)} className="enter-rise h-auto">
      <PanelHeader id={id} title={t("ans.dt.choose")} icon={KeySquare} />
      <div className="flex flex-col gap-3 p-4">
        <p className="measure text-sm text-ink-2">{t("ans.dt.chooseBody")}</p>
        <ul aria-labelledby={id} className="flex flex-col rounded-md border border-rule">
          {found.map((secret) => (
            <li key={`${secretScope(secret)} ${secret.file}`} className="flex flex-col gap-0.5 border-b border-rule px-3 py-3 last:border-b-0">
              <Link href={secretHref(target, secret, all)} className="w-fit rounded-sm font-medium text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                {scopeText(secret.scope, t)}
              </Link>
              {secret.file ? <span className="font-mono text-xs wrap-anywhere text-ink-2">{secret.file}</span> : null}
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}
