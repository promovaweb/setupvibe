/**
 * Root of the web application (spec 0033).
 *
 * The session decides which screen a path may show (FR-001, FR-003, FR-004):
 * without an account every path leads to `/setup`; with an account and no
 * session, to `/login?next=<path>`; with a session, `/setup` and `/login`
 * lead to the dashboard. While the session is being read the page shows the
 * outline of the shell, and when the service does not answer it says so and
 * offers to try again.
 */
import { lazy, Suspense, useEffect, type ComponentType } from "react";
import { Redirect, Route, Router, Switch, useLocation, useSearch } from "wouter";
import { AppShell } from "../components/shell/AppShell.tsx";
import { ErrorNote, Skeleton } from "../components/ui/misc.tsx";
import { LoginPage } from "../features/auth/LoginPage.tsx";
import { DashboardPage } from "../features/dashboard/DashboardPage.tsx";
import { ofEdition } from "../features/modules/MissingModule.tsx";
import { ModulePage } from "../features/modules/ModulePage.tsx";
import { SettingsPage } from "../features/settings/SettingsPage.tsx";
import { SetupPage } from "../features/setup/SetupPage.tsx";
import { AboutPage } from "../modules/about/AboutPage.tsx";
import { DockerPage } from "../modules/docker/DockerPage.tsx";
import { DockerLogsPage } from "../modules/docker/LogsPage.tsx";
import { StackEditorPage } from "../modules/docker/StackEditorPage.tsx";
import { StackSourcesPage } from "../modules/docker/StackSourcesPage.tsx";
import { StacksPage } from "../modules/docker/StacksPage.tsx";
import { DoctorPage } from "../modules/doctor/DoctorPage.tsx";
import { InventoryPage } from "../modules/inventory/InventoryPage.tsx";
import { ItemPage } from "../modules/inventory/ItemPage.tsx";
import { LogsPage } from "../modules/logs/LogsPage.tsx";
import { MigratePage } from "../modules/migrate/MigratePage.tsx";
import { ApiPage } from "../features/api/ApiPage.tsx";
import { MachinePage } from "../modules/machine/MachinePage.tsx";
import { ofAnsible } from "../modules/ansible/gate.tsx";
import { ofProxmox } from "../modules/proxmox/gate.tsx";
import { TailscalePage } from "../modules/tailscale/TailscalePage.tsx";
import { NewUserPage } from "../modules/users/NewUserPage.tsx";
import { UserDetailPage } from "../modules/users/UserDetailPage.tsx";
import { UsersPage } from "../modules/users/UsersPage.tsx";
import { I18nProvider, useI18n } from "../lib/i18n.tsx";
import { useBrowserPath, useBrowserSearch } from "../lib/location.ts";
import { safeNext } from "../lib/validate.ts";
import { AppProvider, useApp } from "./state.tsx";

/**
 * The Proxmox pages load on their first visit (spec 0094): three of the seven
 * editions never open them, and the first load of every screen has a size
 * limit (spec 0033, NFR-005). The outline shows while the chunk arrives.
 */
function onDemand(load: () => Promise<{ default: ComponentType }>): ComponentType {
  const Page = lazy(load);
  return function OnDemand() {
    return (
      <Suspense
        fallback={
          <div aria-busy="true" className="flex flex-col gap-6">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-24" />
          </div>
        }
      >
        <Page />
      </Suspense>
    );
  };
}
const ProxmoxPage = onDemand(() => import("../modules/proxmox/ProxmoxPage.tsx").then((module) => ({ default: module.ProxmoxPage })));
const NodePage = onDemand(() => import("../modules/proxmox/NodePage.tsx").then((module) => ({ default: module.NodePage })));
const GuestDetailPage = onDemand(() => import("../modules/proxmox/GuestDetailPage.tsx").then((module) => ({ default: module.GuestDetailPage })));

// Ansible (spec 0109) comes the same way: its texts and its forms are not in the first load.
const AnsiblePage = onDemand(() => import("../modules/ansible/AnsiblePage.tsx").then((module) => ({ default: module.AnsiblePage })));
const AnsibleProjectPage = onDemand(() => import("../modules/ansible/ProjectPage.tsx").then((module) => ({ default: module.ProjectPage })));

// QEMU is of one edition only (Omarchy): out of the first load too, to give room to the item of Ansible (spec 0109).
const QemuPage = onDemand(() => import("../modules/qemu/QemuPage.tsx").then((module) => ({ default: module.QemuPage })));

// The map of a stack is one screen behind the stack itself: out of the first load as well.
const StackMapPage = onDemand(() => import("../modules/docker/StackMapPage.tsx").then((module) => ({ default: module.StackMapPage })));

/** Page of each module (spec 0034); a module the edition lacks answers with the missing-module page. */
const MODULE_ROUTES = [
  ["/inventory", ofEdition("inventory", InventoryPage)],
  // Screen of one item (spec 0042, FR-005).
  ["/inventory/:id", ofEdition("inventory", ItemPage)],
  ["/users", ofEdition("user", UsersPage)],
  // Dedicated new-user page and user detail page (spec 0060); /users/new must precede /users/:login.
  ["/users/new", ofEdition("user", NewUserPage)],
  ["/users/:login", ofEdition("user", UserDetailPage)],
  ["/doctor", ofEdition("doctor", DoctorPage)],
  ["/logs", ofEdition("logs", LogsPage)],
  // A module with children in the sidebar answers each view at its own address, in one route so the page stays mounted between views (spec 0046, FR-001).
  ["/tailscale/:view?", ofEdition("tailscale", TailscalePage)],
  ["/machine/:view?", ofEdition("machine", MachinePage)],
  ["/about", ofEdition("about", AboutPage)],
  ["/qemu", ofEdition("qemu", QemuPage)],
  // Spec 0090: the servers and, at its own address, one VM or container.
  ["/proxmox", ofProxmox(ProxmoxPage)],
  ["/proxmox/:connection/guests/:vmid", ofProxmox(GuestDetailPage)],
  // Spec 0106: one node of the server.
  ["/proxmox/:connection/node/:node", ofProxmox(NodePage)],
  // Spec 0109: the projects and one of them.
  ["/ansible", ofAnsible(AnsiblePage)],
  ["/ansible/:project", ofAnsible(AnsibleProjectPage)],
  ["/docker/logs/:kind/:ref", ofEdition("docker", DockerLogsPage)],
  ["/docker/stacks/fontes", ofEdition("docker", StackSourcesPage)],
  ["/docker/stacks/new", ofEdition("docker", StackEditorPage)],
  ["/docker/stacks/:name/mapa", ofEdition("docker", StackMapPage)],
  ["/docker/stacks/:name/edit", ofEdition("docker", StackEditorPage)],
  ["/docker/stacks/:name", ofEdition("docker", StacksPage)],
  ["/docker/:view?", ofEdition("docker", DockerPage)],
] as const;

function BootSkeleton() {
  const { t } = useI18n();
  return (
    <div role="status" aria-label={t("app.loading")} className="grid min-h-dvh grid-rows-[var(--topbar)_minmax(0,1fr)] lg:grid-cols-[var(--sidebar)_minmax(0,1fr)]">
      <div className="border-b border-rule bg-paper-2 lg:col-span-2" />
      <div className="hidden flex-col gap-2 border-r border-rule bg-paper-2 p-3 lg:flex">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-9" />
        ))}
      </div>
      <div className="flex flex-col gap-6 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40" />
      </div>
    </div>
  );
}

function Unreachable() {
  const { t } = useI18n();
  const { refresh } = useApp();
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <ErrorNote message={t("app.unreachable")} hint={t("app.unreachableHint")} retryLabel={t("app.retry")} onRetry={() => void refresh()} />
    </main>
  );
}

function Screens() {
  const { boot, session, expired, lostAt } = useApp();
  const [path] = useLocation();
  const search = useSearch();

  useEffect(() => {
    document.title = "SetupVibe";
  }, []);

  if (boot === "loading") return <BootSkeleton />;
  if (boot === "error" || !session) return <Unreachable />;

  if (session.setupRequired) return path === "/setup" ? <SetupPage /> : <Redirect to="/setup" replace />;
  if (!session.authenticated) {
    if (path === "/login") return <LoginPage />;
    if (path === "/setup") return <Redirect to="/login" replace />;
    const from = expired && lostAt ? lostAt : `${path}${search ? `?${search}` : ""}`;
    return <Redirect to={from === "/" ? "/login" : `/login?next=${encodeURIComponent(from)}`} replace />;
  }
  if (path === "/login") return <Redirect to={safeNext(new URLSearchParams(search).get("next"))} replace />;
  if (path === "/setup") return <Redirect to="/" replace />;

  return (
    <AppShell>
      <Switch>
        <Route path="/" component={DashboardPage} />
        <Route path="/settings/:view?" component={SettingsPage} />
        {/* Spec 0048: open on every edition; without a migration to do it says so. */}
        <Route path="/migrate" component={MigratePage} />
        {/* Spec 0050: the API explorer; not under /api, which belongs to the service. */}
        <Route path="/api-docs" component={ApiPage} />
        {MODULE_ROUTES.map(([path, page]) => (
          <Route key={path} path={path} component={page} />
        ))}
        <Route component={ModulePage} />
      </Switch>
    </AppShell>
  );
}

export function App() {
  return (
    <I18nProvider>
      <AppProvider>
        <Router hook={useBrowserPath} searchHook={useBrowserSearch}>
          <Screens />
        </Router>
      </AppProvider>
    </I18nProvider>
  );
}
