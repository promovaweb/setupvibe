/**
 * Users of the web (spec 0034, US-002), in two tabs since spec 0046
 * (FR-004): the check of the working user (`/users`) and the table of the
 * Linux accounts with a text filter and, on the right, the details of the
 * open account (`/users?tab=accounts`). Creating an account and granting
 * sudo run `user create` and `user sudo` through the operation dialog. The
 * filter (`?q=`), the open account (`?item=`) and the form (`?new=1`) live
 * in the address.
 *
 * Keys, as in the TUI: `/` filters, `n` opens the new account, `s` grants
 * sudo to the open account and `u` reads again.
 */
import { useEffect, useId, useMemo, useState } from "react";
import { FilterX, RefreshCw, SearchX, UserPlus, UserX, Users } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { FilterBar } from "../../components/state/FilterBar.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import { useUrlState } from "../../lib/url.ts";
import { AccountDetail } from "./AccountDetail.tsx";
import { AccountsGrid } from "./AccountsGrid.tsx";
import { CreateUserForm } from "./CreateUserForm.tsx";
import { GrantSudoDialog } from "./GrantSudoDialog.tsx";
import { UserChecklist } from "./UserChecklist.tsx";

/** The screen while the accounts are read: the checklist card beside the table card. */
function UsersSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-gutter xl:grid-cols-12">
      <div data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-4 3xl:col-span-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-2 w-full" />
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-9 w-full" />
        ))}
      </div>
      <div data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-8 3xl:col-span-9">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-9 w-64 max-w-full" />
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-8 w-full" />
        ))}
      </div>
    </div>
  );
}

export function UsersPage() {
  const { t } = useI18n();
  const url = useUrlState();
  const data = useResource(api.users, []);
  const [ask, setAsk] = useState<OperationAsk>();
  const [granting, setGranting] = useState(false);

  const query = (url.get("q") ?? "").trim().toLowerCase();
  const accounts = data.data?.accounts ?? [];
  const visible = useMemo(() => (query ? accounts.filter((account) => `${account.name} ${account.uid} ${account.gecos}`.toLowerCase().includes(query)) : accounts), [accounts, query]);
  const open = accounts.find((account) => account.name === url.get("item"));
  const creating = url.get("new") === "1";
  const accountsId = useId();
  const base = useTabsId();
  // An account open in the address belongs to the accounts tab, so a link to it lands there.
  const tab = url.get("tab") === "accounts" || url.get("item") ? "accounts" : "check";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "n") url.set({ new: "1" });
      else if (event.key === "s" && open) setGranting(true);
      else if (event.key === "u") data.reload();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <PageHeader
        title={t("tab.user")}
        description={t("sub.user")}
        actions={
          <>
            <Button onClick={data.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
            <Button variant="primary" onClick={() => url.set({ new: "1" })}>
              <UserPlus size={16} aria-hidden="true" />
              {t("accounts.new")}
            </Button>
          </>
        }
      />
      <RegionState loading={data.loading} failed={data.failed} ready={!!data.data} skeleton={<UsersSkeleton />} error={t("users.error")} onRetry={data.reload}>
        {/* Two tabs (spec 0046, FR-004): the check of the working user, then the accounts with the detail of the open one. */}
        <Tabs
          base={base}
          marker="data-page-tabs"
          label={t("tab.user")}
          value={tab}
          items={[
            { id: "check", label: t("users.t.check"), href: url.href({ tab: null, item: null }), count: data.data?.pending ? data.data.pending : undefined },
            { id: "accounts", label: t("users.accounts"), href: url.href({ tab: "accounts" }), count: accounts.length },
          ]}
          className="-mt-2"
        />
        <TabPanel base={base} value={tab} className={tab === "accounts" ? "lg:flex-row lg:items-start" : undefined}>
          {tab === "accounts" ? (
            <>
              <Panel aria-labelledby={accountsId} style={enter(1)} className="enter-rise flex h-auto min-w-0 flex-1 flex-col">
                <PanelHeader id={accountsId} title={t("users.accounts")} icon={Users} />
                <div className="px-4 pt-3">
                  <FilterBar param="q" label={t("users.filter")} placeholder={t("users.filter")} aside={t("users.count", { n: visible.length })} />
                </div>
                {visible.length ? (
                  <AccountsGrid accounts={visible} activeId={open?.name} href={(account) => url.href({ item: account.name })} />
                ) : (
                  <EmptyNote
                    framed={false}
                    className="p-4"
                    icon={accounts.length ? SearchX : UserX}
                    title={t(accounts.length ? "users.noMatch" : "accounts.empty")}
                    body={t(accounts.length ? "users.noMatchWhy" : "users.emptyWhy")}
                    action={
                      accounts.length ? (
                        <Button onClick={() => url.set({ q: null })}>
                          <FilterX size={16} aria-hidden="true" />
                          {t("mod.clearFilter")}
                        </Button>
                      ) : (
                        <Button variant="primary" onClick={() => url.set({ new: "1" })}>
                          <UserPlus size={16} aria-hidden="true" />
                          {t("accounts.new")}
                        </Button>
                      )
                    }
                  />
                )}
              </Panel>
              {open ? <AccountDetail account={open} closeHref={url.href({ item: null })} onGrant={() => setGranting(true)} /> : null}
            </>
          ) : (
            <div style={enter(1)} className="enter-rise min-w-0">
              <UserChecklist entries={data.data?.checklist ?? []} pending={data.data?.pending ?? 0} />
            </div>
          )}
        </TabPanel>
      </RegionState>
      {creating && !ask ? (
        <CreateUserForm
          onClose={() => url.set({ new: null })}
          onPlan={(next) => {
            setAsk(next);
            url.set({ new: null }, { replace: true });
          }}
        />
      ) : null}
      {granting && open ? (
        <GrantSudoDialog
          name={open.name}
          onClose={() => setGranting(false)}
          onPlan={(next) => {
            setGranting(false);
            setAsk(next);
          }}
        />
      ) : null}
      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) data.reload();
          }}
        />
      ) : null}
    </>
  );
}
