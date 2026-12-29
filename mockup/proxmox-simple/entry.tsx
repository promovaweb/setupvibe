/**
 * Mockup of the simple Proxmox screens (spec 0121, lote PE2a): the real shell
 * of the web over the in-memory service of Storybook, and one address per
 * scenario, with no query string. Served by ./serve.ts; nothing reaches the
 * network and no action runs.
 *
 *   /proxmox                               one server, 7 VMs, 1 on ("Esta máquina")
 *   /proxmox/estados/sem-permissao         the token signs in without permission
 *   /proxmox/estados/sem-vms               the token sees everything, no VM
 *   /proxmox/estados/sem-resposta          the server does not answer
 *   /proxmox/estados/varios                three servers, one a cluster
 *   /proxmox/estados/carregando            reading the servers
 *   /proxmox/pve-oficina[/armazenamento|/backups|/rede|/avancado]   the server page by group
 *   /proxmox/pve-galpao/guests/201         a VM on
 *   /proxmox/pve-oficina/guests/101        a VM off
 *   /proxmox/pve-oficina/guests/100        this machine
 *   /proxmox/pve-oficina/guests/100/desligar   the confirmation of shutting it down
 */
import { createRoot } from "react-dom/client";
import { Link, Route, Router, Switch, useLocation, useParams } from "wouter";
import { useBrowserLocation } from "wouter/use-browser-location";
import { withMockService } from "../../.storybook/decorators.tsx";
import { AppShell } from "../../web/src/components/shell/AppShell.tsx";
import { I18nProvider } from "../../web/src/lib/i18n.tsx";
import { applyTheme, initialTheme } from "../../web/src/lib/theme.ts";
import { galpao, oficina, oficinaParts, semPermissao, semResposta, semVms, varios } from "../../web/src/modules/proxmox/simple/fixtures.ts";
import { GuestPage } from "../../web/src/modules/proxmox/simple/GuestPage.tsx";
import { SERVER_GROUPS, GROUP_SEGMENT, guestPath, type ServerGroup, type SimpleServer } from "../../web/src/modules/proxmox/simple/model.ts";
import { ProxmoxHome } from "../../web/src/modules/proxmox/simple/ProxmoxHome.tsx";
import { ServerPage } from "../../web/src/modules/proxmox/simple/ServerPage.tsx";
import "../../web/src/styles/app.css";

applyTheme(initialTheme());
// The faces load beside the bundle: the bundler would try to inline the /assets fonts (serve.ts serves them).
const faces = document.createElement("link");
faces.rel = "stylesheet";
faces.href = "/fonts.css";
document.head.append(faces);

const SCENARIOS: ReadonlyArray<readonly [path: string, label: string]> = [
  ["/proxmox", "Um servidor cheio"],
  ["/proxmox/estados/sem-permissao", "Sem permissão"],
  ["/proxmox/estados/sem-vms", "Nenhuma VM"],
  ["/proxmox/estados/sem-resposta", "Sem resposta"],
  ["/proxmox/estados/varios", "Vários servidores"],
  ["/proxmox/estados/carregando", "Carregando"],
  ["/proxmox/pve-oficina", "Servidor: Máquinas"],
  ["/proxmox/pve-oficina/armazenamento", "Servidor: Armazenamento"],
  ["/proxmox/pve-oficina/backups", "Servidor: Backups"],
  ["/proxmox/pve-oficina/rede", "Servidor: Rede"],
  ["/proxmox/pve-oficina/avancado", "Servidor: Avançado"],
  ["/proxmox/pve-galpao/guests/201", "VM ligada"],
  ["/proxmox/pve-oficina/guests/101", "VM desligada"],
  ["/proxmox/pve-oficina/guests/100", "Esta máquina"],
  ["/proxmox/pve-oficina/guests/100/desligar", "Esta máquina: desligar"],
];

const ALL: SimpleServer[] = varios();
const find = (name: string) => ALL.find((server) => server.name === name) ?? (name === "pve-galpao" ? galpao() : undefined);

function Home({ servers, loading }: { servers: SimpleServer[]; loading?: boolean }) {
  return <ProxmoxHome servers={servers} loading={loading} />;
}

function Server({ group }: { group: ServerGroup }) {
  const { server: name } = useParams<{ server: string }>();
  const server = find(decodeURIComponent(name));
  if (!server) return <Missing />;
  return <ServerPage server={server} parts={oficinaParts} group={group} />;
}

function Guest({ confirming }: { confirming?: boolean }) {
  const { server: name, vmid } = useParams<{ server: string; vmid: string }>();
  const [, navigate] = useLocation();
  const server = find(decodeURIComponent(name));
  const guest = server?.guests.find((entry) => entry.vmid === Number(vmid));
  if (!server || !guest) return <Missing />;
  const here = guestPath(server.name, guest.vmid);
  return (
    <GuestPage
      guest={guest}
      serverUrl={server.url}
      confirming={confirming}
      onAction={(action) => {
        if (action === "shutdown" && guest.thisMachine) navigate(`${here}/desligar`);
      }}
      onCancelConfirm={() => navigate(here)}
      onConfirm={() => navigate(here)}
    />
  );
}

function Missing() {
  return <p className="text-ink-2">Esta tela fica fora do mockup. Os endereços de hoje continuam valendo no sistema.</p>;
}

/** The list of scenarios, in a quiet strip at the foot of the page; the captures hide it. */
function MockupBar() {
  const [location] = useLocation();
  return (
    <nav data-mockup-bar="" aria-label="Cenários do mockup" className="mt-10 flex flex-wrap gap-2 border-t border-rule pt-4 text-sm">
      {SCENARIOS.map(([path, label]) => (
        <Link key={path} href={path} aria-current={location === path ? "page" : undefined} className="rounded-sm border border-rule px-2 py-1 text-ink-2 no-underline hover:bg-well hover:text-ink aria-[current=page]:border-accent aria-[current=page]:text-ink">
          {label}
        </Link>
      ))}
    </nav>
  );
}

function Pages() {
  return (
    <Router hook={useBrowserLocation}>
      <div className="flex flex-col gap-gutter">
        <Switch>
          <Route path="/proxmox">{() => <Home servers={[oficina()]} />}</Route>
          <Route path="/proxmox/estados/sem-permissao">{() => <Home servers={[semPermissao()]} />}</Route>
          <Route path="/proxmox/estados/sem-vms">{() => <Home servers={[semVms()]} />}</Route>
          <Route path="/proxmox/estados/sem-resposta">{() => <Home servers={[semResposta()]} />}</Route>
          <Route path="/proxmox/estados/varios">{() => <Home servers={varios()} />}</Route>
          <Route path="/proxmox/estados/carregando">{() => <Home servers={[]} loading />}</Route>
          <Route path="/proxmox/:server/guests/:vmid/desligar">{() => <Guest confirming />}</Route>
          <Route path="/proxmox/:server/guests/:vmid">{() => <Guest />}</Route>
          {SERVER_GROUPS.filter((group) => GROUP_SEGMENT[group]).map((group) => (
            <Route key={group} path={`/proxmox/:server/${GROUP_SEGMENT[group]}`}>
              {() => <Server group={group} />}
            </Route>
          ))}
          <Route path="/proxmox/:server">{() => <Server group="machines" />}</Route>
          <Route>
            <Missing />
          </Route>
        </Switch>
      </div>
      <MockupBar />
    </Router>
  );
}

const Shell = withMockService({ path: "/proxmox", edition: "server", hostname: "srv-painel" })(() => (
  <AppShell>
    <Pages />
  </AppShell>
), {} as never);

createRoot(document.getElementById("root")!).render(<I18nProvider>{Shell as never}</I18nProvider>);
