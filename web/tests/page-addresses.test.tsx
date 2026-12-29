/**
 * Clean page addresses without query strings (spec 0111, Lote U1):
 * - AC-001: no screen builds a page URL with `?` or reads `location.search`;
 *   legacy URLs with `?` strip the query via `replace` and open the path.
 * - AC-002: `/login` keeps its destination in `history.state` (validated by
 *   `safeNext`) with no query string, including after session expiry.
 * - AC-003: search, filter and period live in `history.state` (`useScreenState`),
 *   outside the address bar and outside Web Storage.
 */
import { afterEach, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { FakeSocket, fireEvent, mount, PIN, reset, waitFor, within, world } from "./harness.tsx";
import { decodeSegment } from "../src/lib/url.ts";
import { machine, qemu, users } from "./modules/fixtures.ts";

afterEach(reset);

const WEB_SRC = new URL("../src", import.meta.url).pathname;

function walkTs(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTs(full));
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".stories.tsx")) out.push(full);
  }
  return out;
}

/**
 * Modules still migrating in later batches of spec 0111:
 * - modules/docker/ (Lote U2)
 * - modules/proxmox/ (Lote U3)
 * - modules/ansible/ (Lote U4)
 * Plus the low-level URL/location adapters that support them until U4 finishes.
 */
const DEFERRED_FILES = [
  /^modules\/docker\//,
  /^modules\/proxmox\//,
  /^modules\/ansible\//,
  /^lib\/url\.ts$/,
  /^lib\/location\.ts$/,
  /^lib\/api\.ts$/,
  /^components\/state\/FilterBar\.tsx$/,
];

function stripCommentsAndNonPageUrls(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "");
}

// SPECSFY: SPEC-0111 AC-001 US-001 FR-001 NFR-001
test("AC-001: no migrated screen builds a page address with ? or reads location.search", () => {
  const violations: Array<{ file: string; reason: string }> = [];
  for (const full of walkTs(WEB_SRC)) {
    const rel = relative(WEB_SRC, full).replace(/\\/g, "/");
    if (DEFERRED_FILES.some((pattern) => pattern.test(rel))) continue;
    const raw = readFileSync(full, "utf8");
    const code = stripCommentsAndNonPageUrls(raw);
    if (/\buseUrlState\b/.test(code)) violations.push({ file: rel, reason: "imports or calls useUrlState" });
    if (/\buseSearch\b/.test(code)) violations.push({ file: rel, reason: "imports or calls useSearch" });
    if (/\blocation\.search\b/.test(code)) violations.push({ file: rel, reason: "reads location.search" });
    // Page address strings with ? (excluding /api/v1/..., external http(s)://, and regexes).
    const pageQuery = /["'`]\/(?!api\/|mcp\/)[^"'`\n]*\?[a-zA-Z_][a-zA-Z0-9_-]*=/;
    if (pageQuery.test(code)) violations.push({ file: rel, reason: "constructs page URL with query parameter" });
  }
  expect(violations).toEqual([]);
});

// SPECSFY: SPEC-0111 AC-001 US-001 FR-001 NFR-001
test("AC-001: a legacy page address with ? strips the query string and opens the path", async () => {
  for (const [legacy, expectedPath, heading] of [
    ["/?tab=history", "/", "Painel"],
    ["/doctor?tab=ok", "/doctor", "Doctor"],
    ["/users?tab=check", "/users", "Usuários"],
    ["/inventory?status=installed", "/inventory", "Inventário"],
  ] as const) {
    reset();
    const ui = mount(legacy, world({ users: users() }));
    await ui.findByRole("heading", { level: 1, name: heading });
    await waitFor(() => {
      expect(location.pathname).toBe(expectedPath);
      expect(location.search).toBe("");
    });
  }
});

// SPECSFY: SPEC-0111 AC-002 US-001 FR-001 NFR-002
test("AC-002: unauthenticated visit and expired session go to /login without query and return via history.state", async () => {
  const w = world({ session: false });
  const ui = mount("/inventory", w);
  await ui.findByRole("heading", { name: "Entrar" });
  expect(location.pathname).toBe("/login");
  expect(location.search).toBe("");

  fireEvent.change(ui.getByLabelText("PIN de 6 dígitos"), { target: { value: PIN } });
  await ui.findByRole("heading", { level: 1, name: "Inventário" });
  expect(location.pathname).toBe("/inventory");
  expect(location.search).toBe("");

  // Session expires on /doctor -> /login without query -> sign in returns to /doctor.
  reset();
  const w2 = world();
  const ui2 = mount("/doctor", w2);
  await ui2.findByRole("heading", { level: 1, name: "Doctor" });
  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  w2.session = false;
  FakeSocket.last().drop(4401);
  await ui2.findByRole("heading", { name: "Entrar" });
  expect(location.pathname).toBe("/login");
  expect(location.search).toBe("");
  fireEvent.change(ui2.getByLabelText("PIN de 6 dígitos"), { target: { value: PIN } });
  await ui2.findByRole("heading", { level: 1, name: "Doctor" });
  expect(location.pathname).toBe("/doctor");
  expect(location.search).toBe("");
});

// SPECSFY: SPEC-0111 AC-002 US-001 FR-001 NFR-002
test("AC-002: an external destination in history.state is ignored and leads to the Dashboard", async () => {
  const w = world({ session: false });
  const ui = mount("/login", w);
  history.replaceState({ next: "https://evil.example/steal" }, "", "/login");
  await ui.findByRole("heading", { name: "Entrar" });
  fireEvent.change(ui.getByLabelText("PIN de 6 dígitos"), { target: { value: PIN } });
  await ui.findByRole("heading", { level: 1, name: "Painel" });
  expect(location.pathname).toBe("/");
  expect(location.search).toBe("");
});

// SPECSFY: SPEC-0111 AC-003 US-001 FR-001 FR-002 NFR-001
test("AC-003: search and period stay in history.state without changing the address or touching Web Storage", async () => {
  const w = world({ users: users() });
  const ui = mount("/users", w);
  const filter = await ui.findByLabelText("Filtrar contas");
  fireEvent.change(filter, { target: { value: "ana" } });
  await waitFor(() => expect(ui.getByText("1 contas")).toBeTruthy());
  expect(location.pathname).toBe("/users");
  expect(location.search).toBe("");
  expect(JSON.stringify(localStorage)).not.toContain("ana");
  expect(JSON.stringify(sessionStorage)).not.toContain("ana");

  // Reloading the same history entry (or returning via popstate) preserves the search filter.
  const savedState = history.state;
  expect(savedState).toBeTruthy();
  fireEvent.change(filter, { target: { value: "" } });
  await waitFor(() => expect((filter as HTMLInputElement).value).toBe(""));
  history.replaceState(savedState, "", "/users");
  window.dispatchEvent(new PopStateEvent("popstate", { state: savedState }));
  await waitFor(() => expect((filter as HTMLInputElement).value).toBe("ana"));

  // Machine period selector keeps /machine/cpu clean without ?period=.
  reset();
  const wm = world({ machine: machine() });
  const uim = mount("/machine/cpu", wm);
  const btn7d = (await uim.findByRole("radio", { name: "Semana" })) as HTMLInputElement;
  fireEvent.click(btn7d);
  await waitFor(() => expect(btn7d.checked).toBe(true));
  expect(location.pathname).toBe("/machine/cpu");
  expect(location.search).toBe("");

  // QEMU search stays out of the URL.
  reset();
  const wq = world({ edition: "omarchy", qemu: qemu() });
  const uiq = mount("/qemu", wq);
  const qFilter = await uiq.findByLabelText("Filtrar VMs");
  fireEvent.change(qFilter, { target: { value: "de" } });
  const grid = within(await uiq.findByRole("grid", { name: "Máquinas virtuais" }));
  await waitFor(() => expect(grid.getAllByRole("row").filter((row) => row.hasAttribute("data-row")).map((row) => row.getAttribute("data-row"))).toEqual(["dev"]));
  expect(location.pathname).toBe("/qemu");
  expect(location.search).toBe("");
});

// SPECSFY: SPEC-0111 AC-001 US-001 FR-003 NFR-002
test("AC-001: decodeSegment handles encoded /, :, space and malformed % safely", () => {
  expect(decodeSegment(encodeURIComponent("https:443/api"))).toBe("https:443/api");
  expect(decodeSegment(encodeURIComponent("my vm 100%"))).toBe("my vm 100%");
  expect(decodeSegment("vm%2")).toBe("vm%2");
  expect(decodeSegment("100%")).toBe("100%");
  expect(decodeSegment(undefined)).toBe("");
});
