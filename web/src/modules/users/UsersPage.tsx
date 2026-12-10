/**
 * Users module home (`/users`, spec 0060):
 * - Top `UsersDashboard` (`SummaryStrip`) with real metrics from `GET /api/v1/users`.
 * - Two tabs: **Accounts** (default, uniform 1/2/3-column card grid with filter `?q=`)
 *   and **Check** (`?tab=check`, working user checklist).
 * - Legacy links `?new=1` and `?item=<login>` redirect cleanly with `replace` to
 *   `/users/new` and `/users/<login>`.
 *
 * Keys, matching the TUI: `/` filters, `n` opens `/users/new` and `u` reloads.
 */
import { useEffect, useMemo } from "react";
import { FilterX, RefreshCw, SearchX, UserPlus, UserX } from "lucide-react";
import { Link, Redirect, useLocation } from "wouter";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { FilterBar } from "../../components/state/FilterBar.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { conceptIcon } from "../../lib/icons.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import { useUrlState } from "../../lib/url.ts";
import { summarizeUsers } from "./model.ts";
import { UserCardGrid } from "./UserCardGrid.tsx";
import { UserChecklist } from "./UserChecklist.tsx";
import { UsersDashboard } from "./UsersDashboard.tsx";

/** Skeleton matching the Users Dashboard strip and 3-column card grid. */
function UsersSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-section">
      <div className="grid grid-cols-2 gap-6 rounded-lg border border-rule bg-raised px-4 py-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex flex-col gap-1.5">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-6 w-12" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-gutter lg:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-md" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-9 w-28 self-end" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function UsersPage() {
  const { t } = useI18n();
  const url = useUrlState();
  const [, navigate] = useLocation();
  const data = useResource(api.users, []);

  const legacyNew = url.get("new") === "1";
  const legacyItem = url.get("item");

  const query = (url.get("q") ?? "").trim().toLowerCase();
  const accounts = data.data?.accounts ?? [];
  const checklist = data.data?.checklist ?? [];
  const pending = data.data?.pending ?? 0;

  const visible = useMemo(
    () => (query ? accounts.filter((account) => `${account.name} ${account.uid} ${account.gecos}`.toLowerCase().includes(query)) : accounts),
    [accounts, query],
  );
  const summary = useMemo(() => summarizeUsers(accounts, checklist, pending), [accounts, checklist, pending]);

  const base = useTabsId();
  const tab = url.get("tab") === "check" ? "check" : "accounts";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "n") navigate("/users/new");
      else if (event.key === "u") data.reload();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, data]);

  if (legacyNew) return <Redirect to="/users/new" replace />;
  if (legacyItem) return <Redirect to={`/users/${encodeURIComponent(legacyItem)}`} replace />;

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
            <Button asChild variant="primary">
              <Link href="/users/new">
                <UserPlus size={16} aria-hidden="true" />
                {t("accounts.new")}
              </Link>
            </Button>
          </>
        }
      />
      <RegionState loading={data.loading} failed={data.failed} ready={!!data.data} skeleton={<UsersSkeleton />} error={t("users.error")} onRetry={data.reload}>
        <UsersDashboard summary={summary} checkHref={url.href({ tab: "check" })} />
        <Tabs
          base={base}
          marker="data-page-tabs"
          label={t("tab.user")}
          value={tab}
          items={[
            { id: "accounts", label: t("users.accounts"), icon: conceptIcon("accounts"), href: url.href({ tab: null }), count: accounts.length },
            { id: "check", label: t("users.t.check"), icon: conceptIcon("checklist"), href: url.href({ tab: "check" }), count: pending || undefined },
          ]}
          className="-mt-2"
        />
        <TabPanel base={base} value={tab}>
          {tab === "accounts" ? (
            <div style={enter(2)} className="enter-rise flex min-w-0 flex-col gap-4">
              <FilterBar param="q" label={t("users.filter")} placeholder={t("users.filter")} aside={t("users.count", { n: visible.length })} />
              {visible.length ? (
                <UserCardGrid accounts={visible} />
              ) : (
                <EmptyNote
                  className="max-w-none"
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
                      <Button asChild variant="primary">
                        <Link href="/users/new">
                          <UserPlus size={16} aria-hidden="true" />
                          {t("accounts.new")}
                        </Link>
                      </Button>
                    )
                  }
                />
              )}
            </div>
          ) : (
            <div style={enter(2)} className="enter-rise min-w-0">
              <UserChecklist entries={checklist} pending={pending} />
            </div>
          )}
        </TabPanel>
      </RegionState>
    </>
  );
}
