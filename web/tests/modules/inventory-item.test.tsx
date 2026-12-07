/** Screen of one item of the Inventory, /inventory/:id (spec 0042, US-003). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { inventory } from "./fixtures.ts";
import generated from "../../src/i18n/messages.gen.json";

afterEach(reset);

const gen = (generated as Record<string, Record<string, string>>)["pt-BR"]!;
const operations = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);

// SPECSFY: SPEC-0042 AC-010 US-003 FR-003 FR-005
test("AC-010 (0042): the item screen shows the category icon, name, id, explained status, versions side by side, method, site and its actions", async () => {
  const data = inventory();
  data.categories[1]!.items[0] = { ...data.categories[1]!.items[0]!, homepage: "https://nodejs.org/" };
  const ui = mount("/inventory/node", world({ inventory: data }));
  await ui.findByRole("heading", { level: 1, name: "Node" });

  const trail = within(ui.getByRole("navigation", { name: gen["item.trail"]! }));
  expect(trail.getByRole("link", { name: "Inventário" }).getAttribute("href")).toBe("/inventory");
  expect(trail.getByRole("link", { name: "Languages" }).getAttribute("href")).toBe("/inventory?category=languages");
  expect(trail.getByText("node").getAttribute("aria-current")).toBe("page");

  const header = ui.getByRole("heading", { level: 1, name: "Node" }).closest("header")!;
  expect(header.querySelector("[data-category-icon] svg")).not.toBeNull();
  within(header as HTMLElement).getByText("node");
  const badge = within(header as HTMLElement).getByText("desatualizado");
  expect(badge.querySelector("svg") ?? badge.parentElement?.querySelector("svg")).not.toBeNull();

  ui.getByText(gen["legend.outdated"]!);
  ui.getByText(gen["method.mise"]!);
  const facts = within(ui.getByRole("region", { name: gen["item.facts"]! }));
  facts.getByText("24.1.0");
  facts.getByText("22.9.0");
  const site = facts.getByRole("link", { name: "https://nodejs.org/" });
  expect([site.getAttribute("target"), site.getAttribute("rel")]).toEqual(["_blank", "noreferrer"]);

  within(header as HTMLElement).getByRole("button", { name: "Atualizar" });
  within(header as HTMLElement).getByRole("button", { name: "Remover" });
  expect(within(header as HTMLElement).queryByRole("button", { name: "Instalar" })).toBeNull();
});

// SPECSFY: SPEC-0042 AC-011 US-003 FR-005 NFR-002
test("AC-011 (0042): the plan comes only from the button, lists the steps, shows the command without a preview and offers a retry on failure", async () => {
  const w = world({ inventory: inventory() });
  w.ops.steps = [
    { id: "jq", description: "Download jq 1.7.1" },
    { id: "jq-link", description: "Link jq into ~/.local/bin" },
  ];
  const ui = mount("/inventory/jq", w);
  await ui.findByRole("heading", { level: 1, name: "Jq" });
  const section = within(ui.getByRole("region", { name: gen["plan.title.install"]! }));
  // Opening the screen asks for nothing.
  expect(operations(w)).toEqual([]);
  fireEvent.click(section.getByRole("button", { name: gen["plan.ask.install"]! }));
  await section.findByText("Download jq 1.7.1");
  section.getByText("Link jq into ~/.local/bin");
  expect(operations(w)).toEqual([{ command: ["install"], args: ["jq"], options: {}, dry_run: true }]);

  reset();
  const quiet = world({ inventory: inventory() });
  quiet.ops.noPreview = ["setupvibe", "linux", "install", "jq"];
  const second = mount("/inventory/jq", quiet);
  await second.findByRole("heading", { level: 1, name: "Jq" });
  const plain = within(second.getByRole("region", { name: gen["plan.title.install"]! }));
  fireEvent.click(plain.getByRole("button", { name: gen["plan.ask.install"]! }));
  await plain.findByText("setupvibe linux install jq");
  plain.getByText(gen["plan.noPreview"]!);
  expect(plain.queryByRole("list")).toBeNull();

  reset();
  const broken = world({ inventory: inventory() });
  broken.ops.refuse = { ok: false, error: { code: 3, message: "init has not been completed" } };
  const third = mount("/inventory/jq", broken);
  await third.findByRole("heading", { level: 1, name: "Jq" });
  const failed = within(third.getByRole("region", { name: gen["plan.title.install"]! }));
  fireEvent.click(failed.getByRole("button", { name: gen["plan.ask.install"]! }));
  await failed.findByText(gen["plan.failed"]!.replace("{message}", "init has not been completed"));
  broken.ops.refuse = undefined;
  fireEvent.click(failed.getByRole("button", { name: gen["plan.retry"]! }));
  await waitFor(() => expect(operations(broken).length).toBe(2));
});

// SPECSFY: SPEC-0042 AC-012 US-003 FR-005 FR-007
test("AC-012 (0042): an unknown id says the item is not in this edition and links back to the inventory", async () => {
  const ui = mount("/inventory/nao-existe", world({ inventory: inventory() }));
  await ui.findByText(gen["item.notFound"]!);
  expect(ui.getByRole("link", { name: gen["item.back"]! }).getAttribute("href")).toBe("/inventory");
  expect(ui.queryByRole("grid")).toBeNull();
});

import { matchesRoute } from "../../src/app/modules.ts";

// SPECSFY: SPEC-0042 AC-010 US-003 FR-005
test("shell keeps Inventory active in the sidebar and names it in the TopBar on /inventory/:id", async () => {
  expect(matchesRoute("/inventory", "/inventory/node")).toBe(true);
  expect(matchesRoute("/inventory", "/inventory-extra")).toBe(false);
  expect(matchesRoute("/", "/inventory/node")).toBe(false);

  const ui = mount("/inventory/node", world({ inventory: inventory() }));
  await ui.findByRole("heading", { level: 1, name: "Node" });

  const sidebar = within(ui.getByRole("navigation", { name: "Módulos" }));
  expect(sidebar.getByRole("link", { name: /Inventário/ }).getAttribute("aria-current")).toBe("page");
  expect(sidebar.getByRole("link", { name: /Painel/ }).getAttribute("aria-current")).toBeNull();

  const topbar = within(ui.getByRole("navigation", { name: "Você está em" }));
  expect(topbar.getByText("Inventário").getAttribute("aria-current")).toBe("page");
});
