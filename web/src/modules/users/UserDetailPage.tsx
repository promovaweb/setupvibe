/**
 * Dedicated user detail page (`/users/:login`, spec 0060, FR-003 and FR-004):
 * displays all information exposed by `GET /api/v1/users/:name` and every
 * registered account action (`user sudo`, `user nopasswd`, `user nopasswd --remove`)
 * through `OperationDialog`, with explicit consequence confirmation for destructive
 * removal of the passwordless sudo rule.
 */
import { useState } from "react";
import { ArrowLeft, KeyRound, RefreshCw, Shield, ShieldCheck, ShieldOff, ShieldPlus, User, UserX } from "lucide-react";
import { Link, useRoute } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { AlertDialog } from "../../components/ui/dialog.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { ApiError, api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import type { AccountDetails } from "../../lib/types.ts";
import { GrantSudoDialog } from "./GrantSudoDialog.tsx";
import { displayName, isNopasswdAccount, sudoKey, userInitials } from "./model.ts";

const PASSWORD_STATE: Record<string, string> = {
  P: "accounts.passSet",
  PS: "accounts.passSet",
  L: "accounts.passLocked",
  LK: "accounts.passLocked",
  NP: "accounts.passEmpty",
};

function DetailSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-gutter xl:grid-cols-12">
      <div className="flex flex-col gap-gutter xl:col-span-8">
        <div className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
          <Skeleton className="h-5 w-40" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
          <Skeleton className="h-5 w-44" />
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-5 w-2/3" />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}

export function UserDetailPage() {
  const { t } = useI18n();
  const [, params] = useRoute<{ login: string }>("/users/:login");
  const login = decodeSegment(params?.login);
  const [granting, setGranting] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [ask, setAsk] = useState<OperationAsk>();

  const resource = useResource<AccountDetails>(async () => {
    setNotFound(false);
    try {
      const answer = await api.user(login);
      return "account" in answer ? answer.account : answer;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) setNotFound(true);
      throw error;
    }
  }, [login]);

  const account = resource.data;
  const isRoot = login === "root";
  const passState = account?.passwordStatus ? PASSWORD_STATE[account.passwordStatus] : undefined;
  const sudoLabel = account ? sudoKey(account.sudo) : undefined;
  const hasNopasswd = account ? isNopasswdAccount(account) : false;

  const title = account ? displayName(account) : login;

  const openEnableNopasswd = () => {
    setAsk({
      title: t("users.op.enableNopasswd", { name: login }),
      done: t("accounts.done"),
      alert: true,
      request: { command: ["user", "nopasswd"], args: [login], options: {} },
    });
  };

  const openRemoveNopasswdPlan = () => {
    setConfirmRemove(false);
    setAsk({
      title: t("users.op.removeNopasswd", { name: login }),
      done: t("accounts.done"),
      alert: true,
      request: { command: ["user", "nopasswd"], args: [login], options: { remove: true } },
    });
  };

  return (
    <>
      <PageHeader
        title={title}
        description={account?.gecos && account.gecos !== title ? account.gecos : undefined}
        meta={
          account ? (
            <div className="flex flex-wrap items-center gap-2">
              <span
                aria-hidden="true"
                className="flex size-7 items-center justify-center rounded-sm border border-rule bg-well font-display text-xs font-bold text-ink"
              >
                {userInitials(account)}
              </span>
              <span className="font-mono text-sm text-ink-2">@{account.name}</span>
              <span className="num rounded-sm border border-rule bg-well px-2 py-0.5 text-xs text-ink-2">UID {account.uid}</span>
              {sudoLabel ? <StatusBadge tone={account.sudo === "none" ? "off" : "ok"}>{t(sudoLabel)}</StatusBadge> : null}
              {passState ? (
                <StatusBadge tone={account.passwordStatus === "P" || account.passwordStatus === "PS" ? "ok" : "warn"}>{t(passState)}</StatusBadge>
              ) : null}
            </div>
          ) : undefined
        }
        actions={
          <>
            <Button asChild>
              <Link href="/users">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("users.back")}
              </Link>
            </Button>
            <Button onClick={resource.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </>
        }
      />

      {resource.loading && !account ? (
        <div aria-busy="true">
          <DetailSkeleton />
        </div>
      ) : notFound ? (
        <EmptyNote
          className="max-w-none"
          icon={UserX}
          title={t("users.notFound")}
          body={t("users.notFoundWhy", { name: login })}
          action={
            <Button asChild variant="primary">
              <Link href="/users">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("users.backToUsers")}
              </Link>
            </Button>
          }
        />
      ) : resource.failed || !account ? (
        <ErrorNote message={t("users.detailError")} retryLabel={t("app.retry")} onRetry={resource.reload} />
      ) : (
        <div data-layout="fluid" className="grid gap-gutter xl:grid-cols-12">
          <div style={enter(1)} className="enter-rise flex min-w-0 flex-col gap-gutter xl:col-span-8">
            <Panel aria-labelledby="sv-user-identity" className="h-auto">
              <PanelHeader id="sv-user-identity" title={t("users.identity")} icon={User} />
              <div className="p-4">
                <Facts
                  columns
                  rows={[
                    [t("accounts.login"), <span className="font-mono text-sm">{account.name}</span>],
                    ["UID", <span className="num">{account.uid}</span>],
                    ["GID", <span className="num">{account.gid}</span>],
                    [t("accounts.primary"), account.primary ?? "—"],
                    [t("accounts.home"), <span className="font-mono text-sm break-all">{account.home}</span>],
                    ["Shell", <span className="font-mono text-sm break-all">{account.shell}</span>],
                    [t("accounts.groups"), account.groups?.length ? account.groups.join(", ") : "—"],
                  ]}
                />
              </div>
            </Panel>

            <Panel aria-labelledby="sv-user-security" className="h-auto">
              <PanelHeader id="sv-user-security" title={t("users.security")} icon={KeyRound} />
              <div className="p-4">
                <Facts
                  rows={[
                    [
                      t("accounts.sudoRules"),
                      account.rules === undefined
                        ? undefined
                        : account.rules.length
                          ? account.rules.map((rule) => (
                              <span key={rule} className="block font-mono text-sm">
                                {rule}
                              </span>
                            ))
                          : t("accounts.none"),
                    ],
                    [t("accounts.passState"), passState ? t(passState) : account.passwordStatus],
                    [t("accounts.changed"), account.changed],
                    [t("accounts.expires"), account.expires],
                    [t("accounts.inactive"), account.inactive],
                    [t("accounts.accountExpires"), account.accountExpires],
                    [t("accounts.minDays"), account.minDays],
                    [t("accounts.maxDays"), account.maxDays],
                    [t("accounts.warnDays"), account.warnDays],
                  ]}
                />
              </div>
            </Panel>
          </div>

          <div style={enter(2)} className="enter-rise min-w-0 xl:col-span-4">
            <Panel aria-labelledby="sv-user-actions" className="h-auto">
              <PanelHeader id="sv-user-actions" title={t("users.actions")} icon={Shield} />
              <div className="flex flex-col gap-4 p-4">
                <p className="text-sm text-ink-2">{t("users.actionsDesc")}</p>
                {isRoot ? (
                  <p role="note" className="rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-sm text-warn">
                    {t("users.rootProtected")}
                  </p>
                ) : null}

                <div className="flex flex-col gap-3 border-t border-rule pt-3">
                  <div className="flex flex-col gap-1.5">
                    <Button variant="primary" disabled={isRoot} onClick={() => setGranting(true)}>
                      <ShieldPlus size={16} aria-hidden="true" />
                      {t("users.grant")}
                    </Button>
                    <p className="text-xs text-ink-2">{t("users.grantDesc")}</p>
                  </div>

                  {!hasNopasswd ? (
                    <div className="flex flex-col gap-1.5 border-t border-rule pt-3">
                      <Button variant="outline" disabled={isRoot} onClick={openEnableNopasswd}>
                        <ShieldCheck size={16} aria-hidden="true" />
                        {t("users.enableNopasswd")}
                      </Button>
                      <p className="text-xs text-ink-2">{t("users.enableNopasswdDesc", { name: login })}</p>
                    </div>
                  ) : null}

                  <div className="flex flex-col gap-1.5 border-t border-rule pt-3">
                    <Button variant="danger" disabled={isRoot} onClick={() => setConfirmRemove(true)}>
                      <ShieldOff size={16} aria-hidden="true" />
                      {t("users.removeNopasswd")}
                    </Button>
                    <p className="text-xs text-ink-2">{t("users.removeNopasswdDesc")}</p>
                  </div>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      )}

      {granting && account ? (
        <GrantSudoDialog
          name={account.name}
          onClose={() => setGranting(false)}
          onPlan={(next) => {
            setGranting(false);
            setAsk(next);
          }}
        />
      ) : null}

      {confirmRemove ? (
        <AlertDialog
          title={t("users.op.removeNopasswd", { name: login })}
          body={t("users.removeNopasswdConfirm", { name: login })}
          cancelLabel={t("op.cancel")}
          confirmLabel={t("op.review")}
          destructive
          onCancel={() => setConfirmRemove(false)}
          onConfirm={openRemoveNopasswdPlan}
        />
      ) : null}

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) resource.reload();
          }}
        />
      ) : null}
    </>
  );
}
