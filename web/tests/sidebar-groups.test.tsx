/** Groups of the sidebar that open and close, with the state of each one kept in the browser. */
import { afterEach, expect, test } from "bun:test";
import { cleanup } from "@testing-library/react";
import { fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { GROUPS_KEY } from "../src/components/shell/AppSidebar.tsx";

afterEach(reset);

const NAMES = ["Ambiente", "Diagnóstico", "Esta máquina", "Virtualização", "Serviço"];
const list = async (ui: ReturnType<typeof mount>) => {
  const nav = within(await ui.findByRole("navigation", { name: "Módulos" }));
  await nav.findByRole("link", { name: /Doctor/ });
  return nav;
};
type Nav = Awaited<ReturnType<typeof list>>;
const head = (nav: Nav, name: string) => nav.getByRole("button", { name: new RegExp(`^${name}`) });
const open = (nav: Nav) => NAMES.filter((name) => head(nav, name).getAttribute("aria-expanded") === "true");
const saved = () => JSON.parse(localStorage.getItem(GROUPS_KEY) ?? "null");

test("on the first visit only the first group is open, and a closed one takes its links out of reach", async () => {
  const nav = await list(mount("/", world()));
  expect(open(nav)).toEqual(["Ambiente"]);
  const body = (name: string) => document.getElementById(head(nav, name).getAttribute("aria-controls")!)!;
  expect(body("Ambiente").hasAttribute("inert")).toBe(false);
  expect(body("Diagnóstico").hasAttribute("inert")).toBe(true);
});

test("each group keeps its own state after the page is loaded again", async () => {
  const nav = await list(mount("/", world()));
  fireEvent.click(head(nav, "Ambiente"));
  fireEvent.click(head(nav, "Serviço"));
  expect(open(nav)).toEqual(["Serviço"]);
  expect(saved()).toEqual({ env: false, service: true });
  cleanup();
  expect(open(await list(mount("/", world())))).toEqual(["Serviço"]);
});

test("opening a page by its key opens the group it is in, and that is kept too", async () => {
  const nav = await list(mount("/", world()));
  fireEvent.keyDown(document.body, { key: "3" });
  await waitFor(() => expect(open(nav)).toEqual(["Ambiente", "Diagnóstico"]));
  expect(saved()).toEqual({ health: true });
  // The person may still close the group of the open page.
  fireEvent.click(head(nav, "Diagnóstico"));
  expect(open(nav)).toEqual(["Ambiente"]);
  expect(saved()).toEqual({ health: false });
});

test("a damaged value in the browser counts as a first visit", async () => {
  for (const value of ["{", "[1]", "7", '{"env":"no"}']) {
    localStorage.setItem(GROUPS_KEY, value);
    expect(open(await list(mount("/", world())))).toEqual(["Ambiente"]);
    cleanup();
  }
});
