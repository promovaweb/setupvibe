/**
 * Users of the web (spec 0034, US-002): the checklist of the working user in
 * a strip, the table of the Linux accounts with a text filter and, on the
 * right, the details of the open account. Creating an account and granting
 * sudo run `user create` and `user sudo` through the operation dialog. The
 * filter (`?q=`), the open account (`?item=`) and the form (`?new=1`) live
 * in the address.
 *
 * Keys, as in the TUI: `/` filters, `n` opens the new account, `s` grants
 * sudo to the open account and `u` reads again.
 */
import { useEffect, useMemo, useState } from "react";
import { FilterX, RefreshCw, SearchX, UserPlus, UserX } from "lucide-react";
import { GridSkeleton } from "../../components/data/DataGrid.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { FilterBar } from "../../components/state/FilterBar.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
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
              {t("mod.reload")}
            </Button>
            <Button variant="primary" onClick={() => url.set({ new: "1" })}>
              <UserPlus size={16} aria-hidden="true" />
              {t("accounts.new")}
            </Button>
          </>
        }
      />
      <RegionState loading={data.loading} failed={data.failed} ready={!!data.data} skeleton={<GridSkeleton columns={5} />} error={t("users.error")} onRetry={data.reload}>
        <div data-layout="fluid" className="grid gap-5 2xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] 2xl:items-start">
        <div style={enter(1)} className="enter-rise min-w-0">
          <UserChecklist entries={data.data?.checklist ?? []} pending={data.data?.pending ?? 0} />
        </div>
        <div style={enter(2)} className="enter-rise flex min-w-0 flex-col gap-5 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <FilterBar param="q" label={t("users.filter")} placeholder={t("users.filter")} aside={t("users.count", { n: visible.length })} />
            {visible.length ? (
              <AccountsGrid accounts={visible} activeId={open?.name} href={(account) => url.href({ item: account.name })} />
            ) : (
              <EmptyNote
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
          </div>
          {open ? <AccountDetail account={open} closeHref={url.href({ item: null })} onGrant={() => setGranting(true)} /> : null}
        </div>
        </div>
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
