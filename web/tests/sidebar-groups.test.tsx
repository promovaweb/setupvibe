/** Groups of the sidebar that open and close, with the state of each one kept in the browser. */
import { afterEach, expect, test } from "bun:test";
import { cleanup, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { GROUPS_KEY } from "../src/components/shell/AppSidebar.tsx";

afterEach(reset);

const NAMES = ["Sistema", "Ambiente", "Tailscale", "Docker", "Diagnóstico", "Virtualização", "Serviço"];
const list = async (ui: ReturnType<typeof mount>) => {
  const nav = within(await ui.findByRole("navigation", { name: "Módulos" }));
  await nav.findByRole("link", { name: /Doctor/ });
  await nav.findByRole("button", { name: /^Tailscale/ });
  return nav;
};
type Nav = Awaited<ReturnType<typeof list>>;
const head = (nav: Nav, name: string) => nav.getByRole("button", { name: new RegExp(`^${name}`) });
const open = (nav: Nav) => NAMES.filter((name) => head(nav, name).getAttribute("aria-expanded") === "true");
const saved = () => JSON.parse(localStorage.getItem(GROUPS_KEY) ?? "null");

test("on the first visit only the first group is open, and a closed one takes its links out of reach", async () => {
  const nav = await list(mount("/", world()));
  expect(open(nav)).toEqual(["Sistema"]);
  const body = (name: string) => document.getElementById(head(nav, name).getAttribute("aria-controls")!)!;
  expect(body("Sistema").hasAttribute("inert")).toBe(false);
  expect(body("Diagnóstico").hasAttribute("inert")).toBe(true);
});

test("each group keeps its own state after the page is loaded again", async () => {
  const nav = await list(mount("/", world()));
  fireEvent.click(head(nav, "Sistema"));
  fireEvent.click(head(nav, "Serviço"));
  expect(open(nav)).toEqual(["Serviço"]);
  expect(saved()).toEqual({ machine: false, service: true });
  cleanup();
  expect(open(await list(mount("/", world())))).toEqual(["Serviço"]);
});

test("opening a page by its key opens the group it is in, and that is kept too", async () => {
  const nav = await list(mount("/", world()));
  fireEvent.keyDown(document.body, { key: "3" });
  await waitFor(() => expect(open(nav)).toEqual(["Sistema", "Diagnóstico"]));
  expect(saved()).toEqual({ health: true });
  // The person may still close the group of the open page.
  fireEvent.click(head(nav, "Diagnóstico"));
  expect(open(nav)).toEqual(["Sistema"]);
  expect(saved()).toEqual({ health: false });
});

test("About stays at the end, and System, Tailscale and Docker are groups with their own views", async () => {
  const nav = await list(mount("/", world()));
  const top = nav.getAllByRole("link", { name: /^Painel/ })[0]!.closest<HTMLElement>("[data-side-group]")!;
  expect(top.querySelector("[inert]")).toBeNull();
  expect(nav.getAllByRole("link").at(-1)!.textContent).toContain("Sobre");
  const views = (id: string) => [...document.querySelectorAll(`aside [data-side-group="${id}"] [data-sub="${id}"] a`)].map((link) => link.getAttribute("href"));
  expect(views("docker")).toEqual(["/docker", "/docker/services", "/docker/stacks", "/docker/networks", "/docker/volumes", "/docker/images", "/docker/nodes", "/docker/secrets", "/docker/configs", "/docker/logs/history"]);
  expect(views("machine")).toContain("/machine/cpu");
  expect(views("tailscale")[0]).toBe("/tailscale");
  // The key of the module still opens it, and its group with it.
  fireEvent.keyDown(document.body, { key: "5" });
  await waitFor(() => expect(open(nav)).toEqual(["Sistema", "Tailscale"]));
  expect(document.querySelector('aside [data-sub="tailscale"] [aria-current="page"]')!.getAttribute("href")).toBe("/tailscale");
});

test("a damaged value in the browser counts as a first visit", async () => {
  for (const value of ["{", "[1]", "7", '{"docker":"no"}']) {
    localStorage.setItem(GROUPS_KEY, value);
    expect(open(await list(mount("/", world())))).toEqual(["Sistema"]);
    cleanup();
  }
});

test("each group carries its own icon and hue, with the items set back from its name", async () => {
  const nav = await list(mount("/", world()));
  const boxes = NAMES.map((name) => head(nav, name).closest<HTMLElement>("[data-side-group]")!);
  expect(boxes.map((box) => box.dataset.sideGroup)).toEqual(["machine", "env", "tailscale", "docker", "health", "virtual", "service"]);
  const top = nav.getAllByRole("link", { name: /^Painel/ })[0]!.closest<HTMLElement>("[data-side-group]")!;
  expect(top.dataset.sideGroup).toBe("home");
  expect(top.className).toMatch(/\bborder\b/);
  for (const box of boxes) {
    expect(box.className).toMatch(/\bborder\b/);
    expect(box.querySelector('.side-group-icon svg')).not.toBeNull();
    expect(box.querySelector(".side-group-items a")).not.toBeNull();
  }
  expect(new Set(boxes.map((box) => box.querySelector(".side-group-icon svg")!.innerHTML)).size).toBe(NAMES.length);
  const css = await Bun.file(new URL("../src/styles/app.css", import.meta.url)).text();
  const hues = ["machine", "docker", "env", "health", "virtual", "service"].map((id) => new RegExp(`--color-group-${id}: (#[0-9A-F]{6})`).exec(css)?.[1]);
  expect(new Set(hues.filter(Boolean)).size).toBe(6);
  // The minifier drops a second color-mix of the same rule, and the border would come out in full colour.
  for (const rule of css.match(/^\[data-side-group\][^{]*\{[^}]*\}/gm)!) expect(rule.split("color-mix(").length).toBeLessThanOrEqual(2);
});
