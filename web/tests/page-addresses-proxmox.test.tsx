/**
 * Clean page addresses and full-page details for Proxmox (spec 0111, Lote U3):
 * - AC-009: each server has its own page (`/proxmox/:connection`), one page per
 *   section (`/proxmox/:connection/:section`), and full-page details for
 *   storage, disk, pool, network interface, firewall item, cluster item,
 *   backup, job, access item and cloud-init snippet.
 * - AC-010: each tab of a node (`/proxmox/:connection/node/:node/:tab`) and
 *   guest (`/proxmox/:connection/guests/:vmid/:tab`) has its own path, plus
 *   full-page task (`/tasks/:task`) and snapshot (`/snapshots/:snapshot`).
 * - AC-011: at 390 px (phone) section switching stays at hand with a select,
 *   not-found states explain and link back, encoded `/`, `:` and spaces open
 *   directly, and a connection named like a fixed section stays reachable.
 */
import { afterEach, expect, test } from "bun:test";
import { fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import {
  proxmox,
  proxmoxAccess,
  proxmoxBackups,
  proxmoxClusterSample,
  proxmoxDisksSample,
  proxmoxFiles,
  proxmoxFirewall,
  proxmoxGuest,
  proxmoxJobs,
  proxmoxNetwork,
  proxmoxNodeSample,
  proxmoxSnapshots,
  proxmoxStorages,
} from "./modules/fixtures.ts";

afterEach(reset);

function proxmoxWorld(extra: Parameters<typeof world>[0] = {}) {
  return world({
    edition: "linux",
    proxmox: proxmox(),
    proxmoxStorages: { casa: proxmoxStorages() },
    proxmoxDisksState: { casa: proxmoxDisksSample() },
    proxmoxAccess: { casa: proxmoxAccess() },
    proxmoxFirewall: { casa: proxmoxFirewall() },
    proxmoxClusterState: { casa: proxmoxClusterSample() },
    proxmoxNetwork: { casa: proxmoxNetwork() },
    proxmoxFiles: { casa: proxmoxFiles() },
    proxmoxBackups: { casa: proxmoxBackups() },
    proxmoxJobs: { casa: proxmoxJobs() },
    proxmoxNodes: { "casa/pve1": proxmoxNodeSample() },
    proxmoxGuests: { "casa/100": proxmoxGuest() },
    proxmoxSnapshots: { "casa/100": proxmoxSnapshots() },
    ...extra,
  });
}

// SPECSFY: SPEC-0111 AC-009 US-002 FR-003 FR-005
test("AC-009: /proxmox lists servers and opens /proxmox/:connection and each section in its own path", async () => {
  const w = proxmoxWorld();
  const ui = mount("/proxmox", w);
  await ui.findByRole("heading", { level: 1, name: "Proxmox" });
  // Clicking the server link opens /proxmox/casa without query string.
  const serverLink = await ui.findByRole("link", { name: "casa" });
  // /proxmox must not load all 10 heavy sections eagerly.
  expect(w.calls.some((call) => call.path.includes("/storages"))).toBe(false);
  expect(w.calls.some((call) => call.path.includes("/disks"))).toBe(false);
  expect(serverLink.getAttribute("href")).toBe("/proxmox/casa");
  fireEvent.click(serverLink);
  await ui.findByRole("heading", { level: 1, name: "casa" });
  expect(location.pathname).toBe("/proxmox/casa");
  expect(location.search).toBe("");

  // Switching to the Armazenamento group (spec 0121) navigates to /proxmox/casa/storage and loads storages only.
  const storageTab = await ui.findByRole("tab", { name: "Armazenamento" });
  fireEvent.click(storageTab);
  await waitFor(() => expect(location.pathname).toBe("/proxmox/casa/storage"));
  expect(location.search).toBe("");
  await ui.findByRole("grid", { name: /Armazenamentos/ });
});

// SPECSFY: SPEC-0111 AC-009 US-002 FR-003 FR-005
test("AC-009: storage, disk, network, firewall, access, cluster, backup, job and snippet open as full pages", async () => {
  const storageName = proxmoxStorages().storages[0]!.name;
  const disk = proxmoxDisksSample().disks[0]!;
  const iface = proxmoxNetwork().interfaces[0]!;
  const backup = proxmoxBackups().backups[0]!;
  const job = proxmoxJobs().jobs[0]!;
  const snippet = proxmoxFiles().snippets[0]!;
  const user = proxmoxAccess().users[0]!;

  const cases: ReadonlyArray<readonly [path: string, heading: string | RegExp, backHref: string]> = [
    [`/proxmox/casa/storage/${encodeURIComponent(storageName)}`, storageName, "/proxmox/casa/storage"],
    [`/proxmox/casa/disks/device/${encodeURIComponent(disk.node)}/${encodeURIComponent(disk.path)}`, disk.path, "/proxmox/casa/disks"],
    [`/proxmox/casa/network/${encodeURIComponent(iface.node)}/${encodeURIComponent(iface.name)}`, iface.name, "/proxmox/casa/network"],
    ["/proxmox/casa/firewall/rules/0", /Regra 0/i, "/proxmox/casa/firewall/rules"],
    [`/proxmox/casa/access/users/${encodeURIComponent(user.userid)}`, user.userid, "/proxmox/casa/access/users"],
    ["/proxmox/casa/cluster/nodes/pve1", "pve1", "/proxmox/casa/cluster/nodes"],
    [`/proxmox/casa/backups/${encodeURIComponent(backup.node)}/${encodeURIComponent(backup.volid)}`, /Backup/, "/proxmox/casa/backups"],
    [`/proxmox/casa/jobs/${encodeURIComponent(job.id)}`, job.id, "/proxmox/casa/jobs"],
    [`/proxmox/casa/snippets/${encodeURIComponent(snippet.node)}/${encodeURIComponent(snippet.volume)}`, snippet.name, "/proxmox/casa/snippets"],
  ];

  for (const [path, heading, backHref] of cases) {
    reset();
    const ui = mount(path, proxmoxWorld());
    await ui.findByRole("heading", { level: 1, name: heading });
    expect(location.pathname).toBe(path);
    expect(location.search).toBe("");
    // Full page: a Back link to the list.
    const back = ui.getAllByRole("link", { name: /Voltar/i }).find((link) => link.getAttribute("href") === backHref);
    expect(back).toBeTruthy();
  }
});

// SPECSFY: SPEC-0111 AC-010 US-002 FR-005 NFR-002
test("AC-010: node tabs, node task detail, guest tabs and guest snapshot detail use clean paths", async () => {
  const w = proxmoxWorld();
  const ui = mount("/proxmox/casa/node/pve1", w);
  await ui.findByRole("heading", { level: 1, name: "pve1" });
  const tasksTab = await ui.findByRole("tab", { name: "Tarefas" });
  fireEvent.click(tasksTab);
  await waitFor(() => expect(location.pathname).toBe("/proxmox/casa/node/pve1/tasks"));
  expect(location.search).toBe("");

  const upid = proxmoxNodeSample().tasks[0]!.upid;
  const taskPath = `/proxmox/casa/node/pve1/tasks/${encodeURIComponent(upid)}`;
  reset();
  const taskUi = mount(taskPath, proxmoxWorld());
  await taskUi.findByRole("heading", { level: 1 });
  expect(location.pathname).toBe(taskPath);
  expect(location.search).toBe("");
  expect(taskUi.getAllByRole("link", { name: /Voltar/i }).some((link) => link.getAttribute("href") === "/proxmox/casa/node/pve1/tasks")).toBe(true);

  // Guest tabs & snapshot detail
  reset();
  const guestUi = mount("/proxmox/casa/guests/100", proxmoxWorld());
  await guestUi.findByRole("heading", { level: 1, name: "web" });
  const snapTab = await guestUi.findByRole("tab", { name: "Snapshots" });
  fireEvent.click(snapTab);
  await waitFor(() => expect(location.pathname).toBe("/proxmox/casa/guests/100/snapshots"));
  expect(location.search).toBe("");

  reset();
  const snapName = proxmoxSnapshots().snapshots[0]!.name;
  const snapPath = `/proxmox/casa/guests/100/snapshots/${encodeURIComponent(snapName)}`;
  const snapUi = mount(snapPath, proxmoxWorld());
  await snapUi.findByRole("heading", { level: 1, name: snapName });
  expect(location.pathname).toBe(snapPath);
  expect(location.search).toBe("");
  expect(snapUi.getAllByRole("link", { name: /Voltar/i }).some((link) => link.getAttribute("href") === "/proxmox/casa/guests/100/snapshots")).toBe(true);
});

// SPECSFY: SPEC-0111 AC-011 US-002 FR-005 NFR-001
test("AC-011: phone section selector, not-found states with back link, and connection named like a fixed section", async () => {
  // Missing storage shows clear not-found message and link back to /proxmox/casa/storage
  const ui = mount("/proxmox/casa/storage/nao-existe", proxmoxWorld());
  await ui.findByText(/não encontrado/i);
  expect(ui.getAllByRole("link", { name: /Voltar/i }).some((link) => link.getAttribute("href") === "/proxmox/casa/storage")).toBe(true);

  // Connection named "storage" (same as a fixed section) stays reachable at /proxmox/storage
  reset();
  const base = proxmox();
  const renamed = { ...base, connections: base.connections.map((c, i) => (i === 0 ? { ...c, name: "storage" } : c)) };
  const connUi = mount("/proxmox/storage", world({ edition: "linux", proxmox: renamed }));
  await connUi.findByRole("heading", { level: 1, name: "storage" });
  expect(location.pathname).toBe("/proxmox/storage");
  expect(location.search).toBe("");

  // Phone viewport (390px): section selector is a <select> so switching stays at hand without horizontal scroll
  reset();
  const origMatchMedia = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches: query.includes("max-width: 40rem") || query.includes("max-width: 39.99"),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  try {
    const phoneUi = mount("/proxmox/casa", proxmoxWorld());
    await phoneUi.findByRole("heading", { level: 1, name: "casa" });
    const picker = await phoneUi.findByRole("combobox", { name: /Seção/i });
    fireEvent.change(picker, { target: { value: "storage" } });
    await waitFor(() => expect(location.pathname).toBe("/proxmox/casa/storage"));
    expect(location.search).toBe("");
  } finally {
    window.matchMedia = origMatchMedia;
  }
});

// SPECSFY: SPEC-0111 AC-011 US-002 FR-002 NFR-001
test("AC-011: guest filter on /proxmox stays in history.state without modifying the address", async () => {
  // Spec 0121: the full list with its filters lives on the page of the server.
  const ui = mount("/proxmox/casa", proxmoxWorld());
  const search = await ui.findByLabelText("Filtrar por nome ou ID");
  fireEvent.change(search, { target: { value: "web" } });
  await waitFor(() => expect((search as HTMLInputElement).value).toBe("web"));
  expect(location.pathname).toBe("/proxmox/casa");
  expect(location.search).toBe("");
  const grid = within(await ui.findByRole("grid", { name: /VMs e containers/i }));
  expect(grid.getAllByRole("row").some((row) => row.textContent?.includes("web"))).toBe(true);
});

// SPECSFY: SPEC-0111 AC-009 US-002 FR-003 FR-005
test("AC-009: a pool, a firewall item of a node and a backup of a guest open straight from their own address", async () => {
  const volid = proxmoxBackups().backups[0]!.volid;
  const cases = [
    [`/proxmox/casa/disks/pool/${encodeURIComponent("pve1/zfs/tank")}`, "tank", "/proxmox/casa/disks"],
    ["/proxmox/casa/firewall/node/pve1/rules/0", /Regra 0/i, "/proxmox/casa/firewall/node/pve1/rules"],
    [`/proxmox/casa/guests/100/backups/pve1/${encodeURIComponent(volid)}`, /Backup/, "/proxmox/casa/guests/100/backups"],
  ] as const;
  for (const [path, name, list] of cases) {
    reset();
    const ui = mount(path, proxmoxWorld());
    await ui.findByRole("heading", { level: 1, name });
    expect(location.pathname + location.search).toBe(path);
    expect(within(document.querySelector<HTMLElement>("main")!).getByRole("link", { name: "Voltar" }).getAttribute("href")).toBe(list);
  }
});

// SPECSFY: SPEC-0111 AC-011 US-002 FR-005 NFR-001
test("AC-011: an item that does not exist says so on every kind of page and leads to its list", async () => {
  const cases = [
    ["disks/device/pve1/%2Fdev%2Fnada", "disks"],
    ["disks/pool/pve1%2Fzfs%2Fnada", "disks"],
    ["network/pve1/vmbr99", "network"],
    ["access/users/ninguem%40pve", "access/users"],
    ["firewall/groups/nada", "firewall/groups"],
    ["cluster/nodes/pve9", "cluster/nodes"],
    ["snippets/pve1/local%3Asnippets%2Fnada.yaml", "snippets"],
    ["backups/pve1/local%3Abackup%2Fnada.zst", "backups"],
    ["jobs/nada", "jobs"],
    ["guests/100/snapshots/nada", "guests/100/snapshots"],
  ] as const;
  for (const [path, list] of cases) {
    reset();
    const ui = mount(`/proxmox/casa/${path}`, proxmoxWorld());
    await ui.findByText(/não (foi )?encontrad|não existe/i);
    const back = within(document.querySelector<HTMLElement>("main")!).getAllByRole("link", { name: /Voltar/i }).map((link) => link.getAttribute("href"));
    expect([path, back.includes(`/proxmox/casa/${list}`)]).toEqual([path, true]);
  }
});

// SPECSFY: SPEC-0111 AC-009 US-002 FR-003 NFR-002
test("AC-009: each section reads only its own data, and the key u reads it again", async () => {
  const w = proxmoxWorld();
  const ui = mount("/proxmox/casa/storage", w);
  await ui.findByRole("grid", { name: "Armazenamentos de casa" });
  const count = (path: string) => w.calls.filter((call) => call.method === "GET" && call.path === `/api/v1/proxmox/casa/${path}`).length;
  expect([count("storages"), count("disks"), count("network"), count("backups"), count("backup-jobs"), count("access/users"), count("images")]).toEqual([1, 0, 0, 0, 0, 0, 0]);
  fireEvent.keyDown(document.body, { key: "u" });
  await waitFor(() => expect(count("storages")).toBe(2));
});
