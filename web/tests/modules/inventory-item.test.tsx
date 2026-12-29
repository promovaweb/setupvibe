/**
 * Sheet of one item of the Inventory (spec 0042, US-003). Since spec 0052
 * (DEC-001) the sheet opens in a drawer over the list and the old address
 * /inventory/:id leads there; these cases keep the promises of 0042 on the
 * drawer: icon, name, status, versions, method, site, actions, the plan on
 * request and the notice of an unknown id.
 */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { inventory } from "./fixtures.ts";
import generated from "../../src/i18n/messages.gen.json";

afterEach(reset);

const gen = (generated as Record<string, Record<string, string>>)["pt-BR"]!;
const operations = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
/** The dedicated tool page once its sheet is read (spec 0072). */
async function sheet(ui: ReturnType<typeof mount>, name: string) {
  await ui.findByRole("heading", { level: 1, name });
  await waitFor(() => expect(document.querySelector("[data-tool-page]")).toBeTruthy());
  return document.querySelector<HTMLElement>("main") ?? document.body;
}

// SPECSFY: SPEC-0042 AC-010 US-003 FR-003 FR-005
test("AC-010 (0042): the drawer shows the category icon, name, id, explained status, versions, method, site and its actions", async () => {
  const data = inventory();
  data.categories[1]!.items[0] = { ...data.categories[1]!.items[0]!, homepage: "https://nodejs.org/" };
  const ui = mount("/inventory/node", world({ inventory: data }));
  const drawer = await sheet(ui, "Node");
  const d = within(drawer);
  expect(drawer.querySelector("[data-item-icon] svg")).not.toBeNull();
  d.getByText("node");
  const badge = drawer.querySelector("[data-status-badge]") as HTMLElement;
  expect(badge.textContent).toContain("desatualizado");
  expect(badge.querySelector("svg")).not.toBeNull();
  d.getByText(gen["method.mise"]!);
  d.getByText("24.1.0");
  expect(d.getAllByText("22.9.0").length).toBeGreaterThan(0);
  const site = d.getByRole("link", { name: /Site oficial/ });
  expect([site.getAttribute("href"), site.getAttribute("target"), site.getAttribute("rel")]).toEqual(["https://nodejs.org/", "_blank", "noopener noreferrer"]);
  const actions = within(drawer.querySelector("[data-item-actions]") as HTMLElement);
  actions.getByRole("button", { name: "Atualizar" });
  actions.getByRole("button", { name: "Remover" });
  expect(actions.queryByRole("button", { name: "Instalar" })).toBeNull();
});

// SPECSFY: SPEC-0042 AC-011 US-003 FR-005 NFR-002
test("AC-011 (0042): the plan comes only from the button, lists the steps, shows the command without a preview and offers a retry on failure", async () => {
  const w = world({ inventory: inventory() });
  w.ops.steps = [
    { id: "jq", description: "Download jq 1.7.1" },
    { id: "jq-link", description: "Link jq into ~/.local/bin" },
  ];
  const ui = mount("/inventory/jq", w);
  const drawer = within(await sheet(ui, "Jq"));
  // Opening the drawer asks for nothing.
  expect(operations(w)).toEqual([]);
  fireEvent.click(drawer.getByRole("button", { name: "Ver o plano" }));
  const section = within(await drawer.findByRole("region", { name: gen["plan.title.install"]! }));
  fireEvent.click(section.getByRole("button", { name: gen["plan.ask.install"]! }));
  await section.findByText("Download jq 1.7.1");
  section.getByText("Link jq into ~/.local/bin");
  expect(operations(w)).toEqual([{ command: ["install"], args: ["jq"], options: {}, dry_run: true }]);

  reset();
  const quiet = world({ inventory: inventory() });
  quiet.ops.noPreview = ["setupvibe", "linux", "install", "jq"];
  const second = mount("/inventory/jq", quiet);
  const again = within(await sheet(second, "Jq"));
  fireEvent.click(again.getByRole("button", { name: "Ver o plano" }));
  const plain = within(await again.findByRole("region", { name: gen["plan.title.install"]! }));
  fireEvent.click(plain.getByRole("button", { name: gen["plan.ask.install"]! }));
  await plain.findByText(gen["plan.noPreview"]!);
  expect(plain.queryByRole("list")).toBeNull();

  reset();
  const broken = world({ inventory: inventory() });
  broken.ops.refuse = { ok: false, error: { code: 3, message: "init has not been completed" } };
  const third = mount("/inventory/jq", broken);
  const last = within(await sheet(third, "Jq"));
  fireEvent.click(last.getByRole("button", { name: "Ver o plano" }));
  const failed = within(await last.findByRole("region", { name: gen["plan.title.install"]! }));
  fireEvent.click(failed.getByRole("button", { name: gen["plan.ask.install"]! }));
  await failed.findByText(gen["plan.failed"]!.replace("{message}", "init has not been completed"));
  broken.ops.refuse = undefined;
  fireEvent.click(failed.getByRole("button", { name: gen["plan.retry"]! }));
  await waitFor(() => expect(operations(broken).length).toBe(2));
});

// SPECSFY: SPEC-0042 AC-012 US-003 FR-005 FR-007
test("AC-012 (0042): an unknown id says the item is not in this edition, on the item page", async () => {
  const ui = mount("/inventory/nao-existe", world({ inventory: inventory() }));
  await ui.findByText("Item não encontrado");
  expect(location.pathname).toBe("/inventory/nao-existe");
});

import { matchesRoute } from "../../src/app/modules.ts";

// SPECSFY: SPEC-0042 AC-010 US-003 FR-005
test("shell keeps Inventory active in the sidebar and names it in the TopBar with the drawer open", async () => {
  expect(matchesRoute("/inventory", "/inventory/node")).toBe(true);
  expect(matchesRoute("/inventory", "/inventory-extra")).toBe(false);
  expect(matchesRoute("/", "/inventory/node")).toBe(false);

  const ui = mount("/inventory/node", world({ inventory: inventory() }));
  await sheet(ui, "Node");

  const sidebar = within(ui.getByRole("navigation", { name: "Módulos", hidden: true }));
  expect(sidebar.getByRole("link", { name: /Inventário/, hidden: true }).getAttribute("aria-current")).toBe("page");
  expect(sidebar.getAllByRole("link", { name: /^Painel/, hidden: true })[0]!.getAttribute("aria-current")).toBeNull();

  const topbar = within(ui.getByRole("navigation", { name: "Você está em", hidden: true }));
  expect(topbar.getByText("Inventário").getAttribute("aria-current")).toBe("page");
});
